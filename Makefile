# Avec Podman : make COMPOSE="podman compose"
COMPOSE ?= docker compose

.PHONY: up env down build re logs ps clean fclean

up: env
	@# Sans Internet, Docker ne peut pas vérifier les images : on relance celles déjà construites.
	@$(COMPOSE) build || echo ">>> Construction impossible (Internet ? erreur ci-dessus ?) : lancement de la dernière version construite."
	@$(COMPOSE) up -d || { echo ""; echo "Le lancement a échoué :"; $(COMPOSE) logs --tail 4 setup; exit 1; }
	@url="https://localhost:$$(sed -n 's/^SITE_PORT=//p' .env | grep . || echo 2026)"; \
	for i in $$(seq 60); do curl -sk -o /dev/null "$$url" && break; sleep 1; done; \
	curl -sk -o /dev/null "$$url" || { echo "Le site ne répond pas. Voir : make logs"; exit 1; }; \
	echo ""; echo "Le site est prêt : $$url"
	@echo "Le navigateur signale un certificat inconnu : c'est normal en local, continuez."

# Crée le fichier .env s'il n'existe pas.
env:
	@sh script/env.sh

down:
	$(COMPOSE) down

build: env
	$(COMPOSE) build

re: down up

logs:
	$(COMPOSE) logs -f

ps:
	$(COMPOSE) ps -a

# Efface aussi les comptes, les parties et les secrets.
clean:
	$(COMPOSE) down -v

# Comme clean, avec les images du projet (et seulement celles du projet).
fclean:
	$(COMPOSE) down -v --rmi local
