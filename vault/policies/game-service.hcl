# Policy du service game : le strict nécessaire, en lecture seule.

# Mot de passe Postgres de game_user (KV v2)
path "secret/data/game/config" {
  capabilities = ["read"]
}

# Clé PUBLIQUE qui vérifie les sessions. La clé privée reste dans secret/auth/jwt,
# que ce service ne peut pas lire : il ne peut donc pas fabriquer de session.
path "secret/data/game/jwt" {
  capabilities = ["read"]
}

# Révoquer son propre token dès que les secrets sont lus
path "auth/token/revoke-self" {
  capabilities = ["update"]
}
