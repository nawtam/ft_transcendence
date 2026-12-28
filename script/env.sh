#!/bin/sh
# Crée le fichier .env au premier lancement, avec des mots de passe tirés au hasard.
# Un .env déjà présent n'est jamais modifié.
set -eu
cd "$(dirname "$0")/.."
[ -f .env ] && exit 0

secret() { LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 32; }

umask 077
sed \
  -e "s/^POSTGRES_ADMIN_PASSWORD=$/&$(secret)/" \
  -e "s/^GAME_DB_PASSWORD=$/&$(secret)/" \
  -e "s/^AI_DB_PASSWORD=$/&$(secret)/" \
  -e "s/^VAULT_MANAGER_PASSWORD=$/&$(secret)/" \
  .env.example > .env
echo "Fichier .env créé. Ajoutez-y GROQ_API_KEY pour activer l'IA, puis relancez."
