const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const { onMessage } = require('./ws/onMessage');
const { hydrateSessions, DEFAULT_USER_ID, DEFAULT_GAME_ID } = require('./game/sessionStore');
const { initSessionTables, loadSessions } = require('./db/sessionRepo');
const { verifyJwtFromUrl, verifyJwtFromRequest, parseParams, isJwtSkipped, setPublicKey } = require('./ws/verifyJwt');
const { joinRoom, leaveRoom, broadcast } = require('./ws/rooms');
const { quitTable, settleTable, refreshPlayers } = require('./ws/table');
const { createGame, getGame, listGames, joinGame, toPublicGame, isMember, isParticipant, ensureLobbyPlayer, toLobbyState, toPartyState, hydrateGames, keepOneGameEach, persist } = require('./game/gameRegistry');
const { pool, initGamesTable, loadGames, setPassword } = require('./db/gamesRepo');
const { isAllowedOrigin } = require('./security/origin');
const { limits } = require('./security/rateLimit');
const { validateNewGame } = require('./security/validate');
const { registerDevRoutes, devRoutesEnabled } = require('./devRoutes');
const { loadSecrets } = require('./vaultClient');
const { initExtraTables } = require('./db/schema');
const { registerGameRoutes } = require('./routes/game');
const { registerSocialRoutes } = require('./routes/social');
const { openChannel } = require('./social/channel');
const { announceResume } = require('./social/service');

// Code de fermeture lu par le front : session expirée, à renouveler.
const WS_SESSION_EXPIRED = 4401;
const MAX_WS_MESSAGE = 8 * 1024;
// Par joueur et par canal (jeu, social) : chaque onglet ouvre les deux.
const MAX_SOCKETS_PER_USER = 6;
const PING_INTERVAL_MS = 30000;

const app = express();
app.disable('x-powered-by');
// Only the avatar route accepts a larger body: 40 KB of image is about 55 KB in base64.
app.use('/me/avatar', express.json({ limit: '60kb' }));
app.use(express.json({ limit: '16kb' }));

app.use((req, res, next) => {
	if (req.method !== 'GET' && !isAllowedOrigin(req)) {
		return res.status(403).json({ error: 'Origine refusée.' });
	}
	next();
});

function requireAuth(req, res, next) {
	const auth = verifyJwtFromRequest(req);
	if (!auth.ok) {
		return res.status(401).json({ error: auth.error });
	}
	req.userId = String(auth.user.sub);
	req.username = auth.user.username || `joueur-${req.userId}`;
	next();
}

function tooMany(res, retryAfter, error) {
	res.set('Retry-After', String(retryAfter));
	return res.status(429).json({ error });
}

app.get('/health', async (req, res) => {
	try {
		await pool.query('SELECT 1');
		res.json({ status: 'ok', db: 'connected' });
	} catch (err) {
		console.error('health', err.message);
		res.status(503).json({ status: 'error', db: 'unavailable' });
	}
});

app.post('/games', requireAuth, async (req, res, next) => {
	try {
		const quota = limits.createGame.take(req.userId);
		if (!quota.ok) {
			return tooMany(res, quota.retryAfter, 'Tu as créé beaucoup de parties. Réessaie dans quelques minutes.');
		}
		const input = validateNewGame(req.body);
		if (!input.ok) {
			return res.status(400).json({ error: input.error });
		}
		const result = await createGame({ ...input.value, hostUserId: req.userId });
		if (!result.ok) {
			return res.status(result.status || 400).json({ error: result.error });
		}
		ensureLobbyPlayer(result.game, req.userId, req.username);
		settleTable(result.game.gameId);
		refreshPlayers(req.userId);
		res.status(201).json(toPublicGame(result.game, req.userId));
	} catch (err) {
		next(err);
	}
});

app.get('/games', requireAuth, (req, res) => {
	res.json({ games: listGames(req.userId) });
});

app.get('/games/:gameId', requireAuth, (req, res) => {
	const game = getGame(req.params.gameId);
	if (!game) return res.status(404).json({ error: 'Game not found.' });
	res.json(toPublicGame(game, req.userId));
});

app.post('/games/:gameId/join', requireAuth, async (req, res, next) => {
	try {
		const { gameId } = req.params;
		const key = `${req.userId}:${gameId}`;
		const quota = limits.joinFailure.peek(key);
		if (!quota.ok) {
			return tooMany(res, quota.retryAfter, 'Trop de mots de passe essayés. Réessaie dans quelques minutes.');
		}
		// Compté avant la vérification, sinon des essais lancés en parallèle passeraient tous.
		const game = getGame(gameId);
		const passwordNeeded = game?.visibilite === 'prive' && !isParticipant(gameId, req.userId);
		if (passwordNeeded) limits.joinFailure.take(key);

		const result = await joinGame(gameId, req.userId, req.body?.password ?? null);
		if (!result.ok) {
			const status = result.error === 'Game not found.' ? 404 : result.status || 400;
			return res.status(status).json({ error: result.error });
		}
		limits.joinFailure.reset(key);
		settleTable(gameId);
		refreshPlayers(req.userId);
		res.json(toPublicGame(result.game, req.userId));
	} catch (err) {
		next(err);
	}
});

app.post('/games/:gameId/leave', requireAuth, (req, res) => {
	const left = quitTable(req.params.gameId, req.userId);
	if (!left.ok) return res.status(left.status).json({ error: left.error });
	return res.json({ ok: true });
});

registerGameRoutes(app, {
	requireAuth,
	tooMany,
	onLoaded: (game, userId) => announceResume(game, userId).catch((err) => console.error('resume', err.message)),
});
registerSocialRoutes(app, { requireAuth, tooMany });

if (devRoutesEnabled()) {
	console.warn('Routes de test ouvertes : à ne jamais utiliser en production.');
	registerDevRoutes(app);
}

app.use((req, res) => {
	res.status(404).json({ error: 'Not found.' });
});

// Dernier recours : le détail va dans les journaux, le joueur reçoit un message neutre.
app.use((err, req, res, next) => {
	if (res.headersSent) return next(err);
	const status = err.status >= 400 && err.status < 500 ? err.status : 500;
	if (status === 500) console.error('request failed', req.method, req.path, err.message);
	res.status(status).json({ error: status === 500 ? 'Erreur interne.' : 'Requête invalide.' });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_WS_MESSAGE });

server.on('upgrade', (req, socket, head) => {
	socket.on('error', () => socket.destroy());
	if (!isAllowedOrigin(req)) {
		console.warn('WebSocket refusé : origine', JSON.stringify(req.headers.origin));
		socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
		return;
	}
	wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

function refuse(ws, code, text) {
	ws.send(JSON.stringify({ type: 'error', text }));
	ws.close(code, text);
}

function identifySocket(ws, req) {
	if (!isJwtSkipped()) return verifyJwtFromUrl(req.url || '', req.headers.cookie || '');
	const params = parseParams(req.url || '');
	const sub = params?.get('userId') || DEFAULT_USER_ID;
	return {
		ok: true,
		gameId: params?.get('gameId') || DEFAULT_GAME_ID,
		user: { sub, username: params?.get('username') || sub },
	};
}

function keepAlive(ws) {
	ws.isAlive = true;
	ws.on('pong', () => { ws.isAlive = true; });
	if (!ws.user.exp) return;
	// Le jeton n'est vérifié qu'à la connexion : on coupe à son expiration, sinon
	// un joueur déconnecté ou un voleur de session resterait dans la partie.
	const expiry = setTimeout(() => ws.close(WS_SESSION_EXPIRED, 'Session expired.'), ws.user.exp * 1000 - Date.now());
	ws.on('close', () => clearTimeout(expiry));
}

wss.on('connection', (ws, req) => {
	// Sans cet écouteur, une seule trame mal formée arrêtait tout le service,
	// même envoyée par quelqu'un qui n'a pas de compte.
	ws.on('error', () => ws.terminate());

	const auth = identifySocket(ws, req);
	if (!auth.ok) return ws.close(WS_SESSION_EXPIRED, auth.error);
	ws.user = auth.user;
	ws.gameId = auth.gameId;
	ws.canal = parseParams(req.url || '')?.get('canal') === 'social' ? 'social' : 'jeu';

	const userId = String(ws.user.sub);
	const open = [...wss.clients].filter((c) => c.readyState === 1 && c.canal === ws.canal && String(c.user?.sub) === userId);
	if (open.length > MAX_SOCKETS_PER_USER) return refuse(ws, 1013, 'Trop de fenêtres de jeu ouvertes.');

	keepAlive(ws);
	if (ws.canal === 'social') {
		openChannel(ws).catch((err) => {
			console.error('social', err.message);
			ws.close(1011, 'Indisponible.');
		});
		return;
	}

	const { gameId } = ws;
	const game = getGame(gameId);
	if (!game) return refuse(ws, 1008, 'Partie introuvable.');
	if (!isMember(gameId, userId)) return refuse(ws, 1008, "Tu n'es pas inscrit à cette partie.");

	ensureLobbyPlayer(game, userId, ws.user?.username || null);
	persist(game);

	joinRoom(gameId, ws);
	broadcast(gameId, toLobbyState(game));
	if (game.lobby.started) broadcast(gameId, toPartyState(game));
	settleTable(gameId);

	ws.on('message', (raw) => {
		onMessage(ws, raw).catch((err) => {
			console.error('message failed', gameId, err.message);
		});
	});

	ws.on('close', () => {
		leaveRoom(gameId, ws);
		settleTable(gameId);
	});
});

// Repère les joueurs partis sans prévenir (Wi-Fi coupé, ordinateur en veille).
setInterval(() => {
	for (const ws of wss.clients) {
		if (ws.isAlive === false) {
			ws.terminate();
			continue;
		}
		ws.isAlive = false;
		ws.ping();
	}
}, PING_INTERVAL_MS).unref();

async function start() {
	const secrets = await loadSecrets();
	if (secrets) {
		setPassword(secrets.pgPassword);
		setPublicKey(secrets.publicKey);
		console.log('Secrets lus dans Vault');
	}
	await initGamesTable();
	await initSessionTables();
	await initExtraTables(pool);
	const [rows, sessions] = await Promise.all([loadGames(), loadSessions()]);
	hydrateGames(rows);
	hydrateSessions(sessions);
	keepOneGameEach();
	// Personne n'est encore connecté : les lobbies oubliés se vident, les autres joueurs reviennent.
	for (const { gameId } of rows) settleTable(gameId);
	server.listen(3001, () => console.log('game listening on 3001'));
}

start().catch((err) => {
	console.error('game boot failed', err.message);
	process.exit(1);
});
