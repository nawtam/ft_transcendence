"""
CONTRAT game <-> ia (HTTP interne, appelé par le service game uniquement)

Pour chaque message d'un joueur :
  1. POST /interpret  → intention structurée (voir intention.py), ou null
  2. game cherche la cible dans la base, juge l'action selon les règles et change l'état
  3. POST /narrate avec game_result, le résultat officiel
  4. game envoie narrator_message au joueur

Si /interpret rend null ou tombe en panne, game utilise son interpréteur local :
le jeu continue sans IA, avec des récits tirés de la base de contenu.

L'IA ne modifie jamais l'état de la partie et n'annonce jamais un résultat.
"""

from typing import Annotated, Any, Optional

from pydantic import BaseModel, Field

from src.schemas.intention import Intention

# Mêmes plafonds que le service game, avec de la marge : une requête qui les
# dépasse ne vient pas du jeu.
Name = Annotated[str, Field(max_length=200)]
Text = Annotated[str, Field(max_length=600)]
MAX_USER_MESSAGE = 500
MAX_HISTORY = 60


class Nomme(BaseModel):
    id: Name
    nom: Name


class Sortie(Nomme):
    ouvert: bool = True


class Ennemi(Nomme):
    pv: int = 0


class Decor(Nomme):
    action: Name = ""


class Joueur(BaseModel):
    nom: Name = "Aventurier"
    classe: Name = ""
    pv: int = 0
    pv_max: int = 0
    inventaire: list[Nomme] = Field(default_factory=list, max_length=200)
    capacite: Name = ""
    en_barque: bool = False


class Attente(BaseModel):
    """Ce que le jeu vient de demander au joueur : énigme, choix, confirmation."""

    type: Name
    question: Text = ""
    options: list[Name] = Field(default_factory=list, max_length=20)


class Scene(BaseModel):
    """Seulement ce que le joueur a sous les yeux. Aucun secret n'y figure."""

    lieu: Nomme
    sorties: list[Sortie] = Field(default_factory=list, max_length=20)
    personnes: list[Nomme] = Field(default_factory=list, max_length=20)
    ennemis: list[Ennemi] = Field(default_factory=list, max_length=50)
    objets: list[Nomme] = Field(default_factory=list, max_length=200)
    decor: list[Decor] = Field(default_factory=list, max_length=20)
    compagnons: list[Nomme] = Field(default_factory=list, max_length=10)
    joueur: Joueur = Field(default_factory=Joueur)
    quetes: list[Text] = Field(default_factory=list, max_length=20)
    carte: list[Nomme] = Field(default_factory=list, max_length=60)
    attente: Optional[Attente] = None


class InterpretRequest(BaseModel):
    user_message: str = Field(min_length=1, max_length=MAX_USER_MESSAGE)
    messages_history: list[dict[str, str]] = Field(default_factory=list, max_length=MAX_HISTORY)
    universe_context: Name
    scene: Scene
    recent_events: list[dict[str, Any]] = Field(default_factory=list, max_length=100)


class InterpretResponse(BaseModel):
    intention: Optional[Intention] = None
    erreur: Optional[str] = None


class Interlocuteur(BaseModel):
    nom: Name = ""
    voix: Text = ""
    caractere: Text = ""


class SceneRecit(BaseModel):
    lieu: Name = ""
    ambiance: Text = ""
    pnj: Optional[Interlocuteur] = None


class NarrateRequest(BaseModel):
    user_message: str = Field(min_length=1, max_length=MAX_USER_MESSAGE)
    messages_history: list[dict[str, str]] = Field(default_factory=list, max_length=MAX_HISTORY)
    universe_context: Name
    scene: SceneRecit = Field(default_factory=SceneRecit)
    game_result: dict[str, Any]


class NarrateResponse(BaseModel):
    narrator_message: str
