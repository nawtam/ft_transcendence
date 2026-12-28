"""Intention du joueur : le seul format que l'IA a le droit de rendre.

Elle dit ce que le joueur VEUT faire, jamais ce qui arrive. Le service game
vérifie de son côté que la cible existe et que l'action est permise.
"""

from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

TypeIntention = Literal[
    "deplacement",
    "examen",
    "ramassage",
    "utilisation",
    "attaque",
    "dialogue",
    "don",
    "demande",
    "interaction",
    "pouvoir",
    "repos",
    "reponse",
    "question",
    "autre",
    "ambigu",
]
Nom = Annotated[str, Field(max_length=80)]
Phrase = Annotated[str, Field(max_length=200)]


class Intention(BaseModel):
    """Records what the player wants to do. Always call this exactly once."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    type: TypeIntention = Field(description="Kind of action the player wants to perform.")
    cible: Optional[Nom] = Field(
        default=None,
        description="Who or what the action aims at: id from the scene, or the name the player used if it is not in the scene.",
    )
    objet: Optional[Nom] = Field(
        default=None,
        description="Item taken, used, given, requested, or weapon used: id from the scene, or the name the player used.",
    )
    intention: Optional[Phrase] = Field(default=None, description="What the player wants, in a few French words.")
    question: Optional[Phrase] = Field(
        default=None,
        description="Only when type is 'ambigu': one short French question to ask the player, in the tone of the universe.",
    )
