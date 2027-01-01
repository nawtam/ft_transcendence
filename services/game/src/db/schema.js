/**
 * Tables ajoutées après la création de la base : sauvegardes, profils, amis, messages.
 *
 * Le même SQL est rejoué par database/init/05-social-sauvegardes.sql sur une base
 * neuve. Ici, il met à niveau une base déjà en service, sans rien effacer.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS saves (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id TEXT NOT NULL,
    game_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('auto', 'manuelle')),
    name TEXT NOT NULL,
    format INTEGER NOT NULL,
    summary JSONB NOT NULL,
    state JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_saves_owner ON saves (owner_id, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS saves_auto_game_key ON saves (game_id) WHERE kind = 'auto';

CREATE TABLE IF NOT EXISTS player_stat (
    user_id TEXT PRIMARY KEY,
    games_played INTEGER NOT NULL DEFAULT 0,
    victories INTEGER NOT NULL DEFAULT 0,
    defeats INTEGER NOT NULL DEFAULT 0,
    total_xp INTEGER NOT NULL DEFAULT 0,
    total_duration_sec INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS match_history (
    id SERIAL PRIMARY KEY,
    game_id TEXT NOT NULL,
    universe_slug TEXT NOT NULL,
    game_mode TEXT NOT NULL,
    winner_id TEXT,
    duration_sec INTEGER NOT NULL DEFAULT 0,
    played_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS match_players (
    match_id INTEGER NOT NULL REFERENCES match_history (id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    character_id TEXT,
    character_name TEXT,
    result TEXT NOT NULL CHECK (result IN ('victory', 'defeat', 'draw')),
    xp_gained INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (match_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_match_players_user_id ON match_players (user_id);
-- Une partie compte une seule fois : recharger la même sauvegarde ne rapporte rien de plus.
CREATE UNIQUE INDEX IF NOT EXISTS match_history_game_id_key ON match_history (game_id);

CREATE TABLE IF NOT EXISTS profiles (
    user_id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT 'epee',
    last_seen TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles (lower(username));

-- Uploaded avatars (JPEG, 256 x 256). No row means the default avatar.
CREATE TABLE IF NOT EXISTS avatars (
    user_id TEXT PRIMARY KEY REFERENCES profiles (user_id) ON DELETE CASCADE,
    image BYTEA NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Une seule ligne par paire : user_a est toujours le plus petit des deux identifiants.
CREATE TABLE IF NOT EXISTS friendships (
    user_a TEXT NOT NULL,
    user_b TEXT NOT NULL,
    requested_by TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('demande', 'amis')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_a, user_b),
    CHECK (user_a < user_b COLLATE "C" AND requested_by IN (user_a, user_b))
);
CREATE INDEX IF NOT EXISTS idx_friendships_user_b ON friendships (user_b);

CREATE TABLE IF NOT EXISTS blocks (
    user_id TEXT NOT NULL,
    blocked_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, blocked_id),
    CHECK (user_id <> blocked_id)
);

CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind TEXT NOT NULL CHECK (kind IN ('prive', 'groupe')),
    title TEXT NOT NULL DEFAULT '',
    -- « a:b » pour une conversation privée : jamais deux fils pour la même paire.
    pair_key TEXT UNIQUE,
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS conversation_members (
    conversation_id UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    last_read_id BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_conversation_members_user ON conversation_members (user_id);
CREATE TABLE IF NOT EXISTS messages (
    id BIGSERIAL PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    author_id TEXT NOT NULL,
    body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages (conversation_id, id DESC);

CREATE TABLE IF NOT EXISTS game_invitations (
    game_id TEXT NOT NULL,
    to_user TEXT NOT NULL,
    from_user TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (game_id, to_user)
);
CREATE INDEX IF NOT EXISTS idx_game_invitations_to ON game_invitations (to_user);

-- Une ligne par sujet : ref est le joueur, la partie ou le groupe concerné.
CREATE TABLE IF NOT EXISTS notifications (
    user_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('demande_ami', 'ami_accepte', 'invitation', 'groupe')),
    ref TEXT NOT NULL,
    from_user TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, type, ref)
);
`;

async function initExtraTables(pool) {
  await pool.query(SCHEMA);
}

module.exports = { SCHEMA, initExtraTables };
