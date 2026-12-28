import { refreshSession } from '../context/authSession';

export type StatutPartie = 'connexion' | 'connecte' | 'reconnexion' | 'session-expiree' | 'refuse';

export interface LienPartie {
  /** Renvoie false si le message n'est pas parti. */
  envoyer: (message: object) => boolean;
  fermer: () => void;
}

interface Reactions {
  surOuverture?: (envoyer: LienPartie['envoyer']) => void;
  surMessage: (donnees: any) => void;
  surStatut?: (statut: StatutPartie) => void;
}

// Codes de fermeture envoyés par le service game.
const SESSION_EXPIREE = 4401;
const ACCES_REFUSE = 1008;
const ATTENTES_MS = [1000, 2000, 4000, 8000, 15000];

/** Connexion à une partie, partagée par le lobby et la page de jeu. */
export const ouvrirPartie = (gameId: string, reactions: Reactions) =>
  ouvrirCanal(`gameId=${encodeURIComponent(gameId)}`, reactions);

/** Canal personnel du joueur : présence des amis, messages, invitations. */
export const ouvrirCanalSocial = (reactions: Reactions) => ouvrirCanal('canal=social', reactions);

/** Coupure réseau : on revient tout seul. Session expirée : on la renouvelle, puis on revient. */
function ouvrirCanal(parametres: string, { surOuverture, surMessage, surStatut }: Reactions): LienPartie {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const url = `${proto}://${window.location.host}/api/game?${parametres}`;
  let ws: WebSocket;
  let essais = 0;
  let sessionRenouvelee = false;
  let ferme = false;
  let pageQuittee = false;
  let minuterie: number | undefined;

  const envoyer = (message: object) => {
    if (ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(message));
    return true;
  };

  const connecter = () => {
    if (ferme || pageQuittee) return;
    const lien = new WebSocket(url);
    ws = lien;

    ws.onopen = () => {
      if (ferme) return;
      surStatut?.('connecte');
      surOuverture?.(envoyer);
    };

    ws.onmessage = (event) => {
      if (ferme) return;
      let donnees;
      try {
        donnees = JSON.parse(String(event.data));
      } catch {
        return; // message illisible : ignoré
      }
      if (donnees.type !== 'error') {
        essais = 0;
        sessionRenouvelee = false;
      }
      surMessage(donnees);
    };

    ws.onclose = async (event) => {
      if (ferme || pageQuittee || ws !== lien) return;
      if (event.code === ACCES_REFUSE) {
        surStatut?.('refuse');
        return;
      }
      surStatut?.('reconnexion');
      if (event.code === SESSION_EXPIREE) {
        if (sessionRenouvelee || !(await refreshSession())) {
          if (!ferme) surStatut?.('session-expiree');
          return;
        }
        sessionRenouvelee = true;
        connecter();
        return;
      }
      minuterie = window.setTimeout(connecter, ATTENTES_MS[Math.min(essais, ATTENTES_MS.length - 1)]);
      essais += 1;
    };
  };

  // En quittant le site, Chrome peut garder la page en mémoire avec sa connexion ouverte :
  // le joueur resterait « en partie » pour ses amis. On coupe au départ, on revient au retour.
  const partir = () => {
    pageQuittee = true;
    window.clearTimeout(minuterie);
    ws.close();
  };
  const revenir = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    pageQuittee = false;
    essais = 0;
    connecter();
  };
  window.addEventListener('pagehide', partir);
  window.addEventListener('pageshow', revenir);

  surStatut?.('connexion');
  connecter();

  return {
    envoyer,
    fermer: () => {
      ferme = true;
      window.removeEventListener('pagehide', partir);
      window.removeEventListener('pageshow', revenir);
      window.clearTimeout(minuterie);
      ws.close();
    },
  };
}

export const libelleStatut: Record<StatutPartie, string> = {
  connexion: 'Connexion…',
  connecte: '',
  reconnexion: 'Connexion perdue, reconnexion…',
  'session-expiree': 'Session expirée : reconnecte-toi.',
  refuse: 'Connexion refusée par le serveur.',
};
