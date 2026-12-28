# Policy du service ia : la clé Groq, en lecture seule, et rien d'autre.

path "secret/data/ia/config" {
  capabilities = ["read"]
}

# Révoquer son propre token dès que la clé est lue
path "auth/token/revoke-self" {
  capabilities = ["update"]
}
