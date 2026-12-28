#!/bin/sh
# Prépare le certificat HTTPS et Vault, puis s'arrête. Remplace les 20 minutes de
# commandes manuelles de 1-Doc_modules/cyber/setup.md.
#
# Rejoué à chaque lancement : ce qui existe déjà est gardé, et Vault, qui se
# verrouille à chaque redémarrage, est déverrouillé.
set -eu
umask 077

export VAULT_ADDR="${VAULT_ADDR:-http://vault:8200}"
KEYS=/vault/setup/keys.json

say() { echo "[setup] $*"; }
fail() { say "ERREUR : $*"; exit 1; }

# --- 1. Certificat du site (auto-signé, propre à cette machine) ----------------
if [ ! -s /certs/server.crt ]; then
  openssl req -x509 -newkey rsa:2048 -nodes -days 825 \
    -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
    -keyout /certs/server.key -out /certs/server.crt 2>/dev/null
  chown -R 101:101 /certs # utilisateur nginx de l'image du gateway
  say "certificat HTTPS créé"
fi

# --- 2. Vault : démarrage, clés, déverrouillage ----------------------------------
status=""
for _ in $(seq 60); do
  # Code de sortie 2 = verrouillé : ce n'est pas une panne, seule la réponse compte.
  status=$(vault status -format=json 2>/dev/null || true)
  [ -n "$status" ] && break
  sleep 1
done
[ -n "$status" ] || fail "Vault ne répond pas."

if [ "$(echo "$status" | jq -r .initialized)" = false ]; then
  vault operator init -format=json > "$KEYS.tmp"
  mv "$KEYS.tmp" "$KEYS"
  say "Vault initialisé"
fi
[ -s "$KEYS" ] || fail "les clés de Vault sont introuvables. « docker compose down -v » repart de zéro (efface les comptes et les parties)."

if [ "$(vault status -format=json 2>/dev/null | jq -r .sealed)" = true ]; then
  # Trois clés sur cinq suffisent.
  jq -r '.unseal_keys_b64[:3][]' "$KEYS" | while read -r key; do
    vault operator unseal "$key" > /dev/null
  done
  say "Vault déverrouillé"
fi
VAULT_TOKEN=$(jq -r .root_token "$KEYS")
export VAULT_TOKEN

# Juste après le déverrouillage, Vault refuse encore les demandes un court instant.
for _ in $(seq 30); do
  vault token lookup > /dev/null 2>&1 && break
  sleep 1
done

# --- 3. Moteurs de secrets ---------------------------------------------------------
engines=$(vault secrets list -format=json)
echo "$engines" | jq -e 'has("secret/")' > /dev/null || vault secrets enable -path=secret -version=2 kv > /dev/null
echo "$engines" | jq -e 'has("database/")' > /dev/null || vault secrets enable database > /dev/null
vault auth list -format=json | jq -e 'has("approle/")' > /dev/null || vault auth enable approle > /dev/null
# Trace de chaque accès aux secrets (valeurs hachées).
vault audit list -format=json 2>/dev/null | jq -e 'has("file/")' > /dev/null 2>&1 \
  || vault audit enable file file_path=/vault/data/audit.log > /dev/null

# Un moteur KV tout neuf met un instant à être prêt.
for _ in $(seq 30); do
  vault kv list secret > /dev/null 2>&1 && break
  # « Pas de valeur » est une réponse normale : le moteur est prêt.
  vault kv list secret 2>&1 | grep -q "No value found" && break
  sleep 1
done

# --- 4. Secrets ----------------------------------------------------------------------
# Clé qui signe les sessions : créée une seule fois, sinon tout le monde serait déconnecté.
if vault kv get secret/auth/jwt 2>&1 | grep -q "No value found"; then
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out /tmp/private.pem 2>/dev/null
  openssl pkey -in /tmp/private.pem -pubout -out /tmp/public.pem
  vault kv put secret/auth/jwt private_key=@/tmp/private.pem public_key=@/tmp/public.pem > /dev/null
  vault kv put secret/game/jwt public_key=@/tmp/public.pem > /dev/null
  rm -f /tmp/private.pem /tmp/public.pem
  say "clé de session créée"
fi

# Recopiés du .env à chaque lancement : il suffit de le modifier puis de relancer.
# Passés par l'entrée standard, ils n'apparaissent pas dans la liste des processus.
jq -n '{pg_password: env.GAME_DB_PASSWORD}' | vault kv put secret/game/config - > /dev/null
jq -n '{groq_api_key: (env.GROQ_API_KEY // "")}' | vault kv put secret/ia/config - > /dev/null

# --- 5. Comptes PostgreSQL temporaires pour auth ---------------------------------------
jq -n '{
  plugin_name: "postgresql-database-plugin",
  connection_url: "postgresql://{{username}}:{{password}}@postgres:5432/db_auth?sslmode=disable",
  allowed_roles: "auth-db-role",
  username: "vault_manager",
  password: env.VAULT_MANAGER_PASSWORD
}' | vault write database/config/postgres-db - > /dev/null \
  || fail "le .env ne correspond pas aux données déjà présentes (nouveau dossier, ou mot de passe modifié).
        Remettez l'ancien .env, ou repartez de zéro avec « docker compose down -v » (efface les comptes et les parties)."
vault write database/roles/auth-db-role \
  db_name=postgres-db \
  creation_statements="CREATE ROLE \"{{name}}\" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}' IN ROLE auth_role;" \
  default_ttl=1h max_ttl=24h > /dev/null

# --- 6. Une identité par service, limitée à ses propres secrets --------------------------
identity() {
  service=$1 ttl=$2 max=$3
  vault policy write "$service-service" "/policies/$service-service.hcl" > /dev/null
  vault write "auth/approle/role/$service-service" \
    token_policies="$service-service" token_ttl="$ttl" token_max_ttl="$max" > /dev/null
  # Le role_id n'est pas un secret : un nom fixe évite de le recopier dans le .env.
  vault write "auth/approle/role/$service-service/role-id" role_id="$service-service" > /dev/null

  # Chaque service ne monte que son dossier : il ne voit pas le secret des autres.
  file="/secrets/$service/secret_id"
  if [ ! -s "$file" ]; then
    vault write -f -format=json "auth/approle/role/$service-service/secret-id" | jq -j .data.secret_id > "$file"
  fi
  chown -R 1000:1000 "/secrets/$service"
}
identity auth 1h 4h
identity game 5m 10m
identity ia 5m 10m

[ -n "${GROQ_API_KEY:-}" ] || say "pas de GROQ_API_KEY dans .env : le maître du jeu répondra avec les textes du jeu, sans l'IA"
say "prêt"
