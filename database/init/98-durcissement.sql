-- Moindre privilège entre les bases : chaque compte n'entre que dans la sienne.
-- Par défaut, Postgres laisse n'importe quel compte se connecter à n'importe
-- quelle base : une faille dans le jeu aurait donné un pied dans db_auth.
--
-- Sur une base déjà créée, ce fichier ne se lance pas tout seul :
--   docker compose exec postgres sh -c 'psql -U "$POSTGRES_USER" -f /docker-entrypoint-initdb.d/98-durcissement.sql'

REVOKE CONNECT, TEMPORARY ON DATABASE db_auth FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE db_game FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE db_ai   FROM PUBLIC;

-- game_user et ai_user ont déjà tous les droits sur leur base (00-create-databases.sh).
-- Les comptes temporaires créés par Vault héritent de auth_role.
GRANT CONNECT ON DATABASE db_auth TO auth_role;

\connect db_auth

-- auth_role n'est plus propriétaire des tables : le service auth peut lire et
-- écrire des lignes, mais plus supprimer ou modifier une table.
ALTER TABLE users          OWNER TO CURRENT_USER;
ALTER TABLE refresh_tokens OWNER TO CURRENT_USER;

GRANT SELECT, INSERT, UPDATE         ON users          TO auth_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON refresh_tokens TO auth_role;
GRANT USAGE, SELECT ON SEQUENCE users_id_seq, refresh_tokens_id_seq TO auth_role;
