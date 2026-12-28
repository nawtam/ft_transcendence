import logging

from langchain_groq import ChatGroq
from langchain_core.messages import AIMessage, SystemMessage
from pydantic import ValidationError

from src.core.config import GROQ_API_KEY, GROQ_MODEL, MODEL_OPTIONS
from src.core.state import InterpretState
from src.prompts.templates import REFEREE_SYSTEM_PROMPT
from src.schemas.game_state import Scene
from src.schemas.intention import Intention
from src.utils.helpers import plain

logger = logging.getLogger(__name__)

# Une intention tient en une ligne ; le reste laisse la place à la réflexion du modèle.
MAX_INTENTION_TOKENS = 1024

_referee_llm: ChatGroq | None = None


def get_referee_llm() -> ChatGroq:
    global _referee_llm
    if _referee_llm is None:
        if not GROQ_API_KEY:
            raise RuntimeError("GROQ_API_KEY not found — check your .env file")
        _referee_llm = ChatGroq(
            model=GROQ_MODEL,
            temperature=0,
            api_key=GROQ_API_KEY,
            max_tokens=MAX_INTENTION_TOKENS,
            timeout=10,
            **MODEL_OPTIONS,
        )
    return _referee_llm


def _liste(elements: list, suffixe=lambda _e: "") -> str:
    return "; ".join(f"{plain(e.id)} = {plain(e.nom)}{suffixe(e)}" for e in elements) or "none"


def describe_scene(scene: Scene) -> str:
    """La scène en quelques lignes : chaque élément avec son identifiant et son nom."""
    joueur = scene.joueur
    lignes = [
        f"Place: {plain(scene.lieu.id)} = {plain(scene.lieu.nom)}",
        f"Exits: {_liste(scene.sorties, lambda s: '' if s.ouvert else ' (blocked)')}",
        f"People here: {_liste(scene.personnes)}",
        f"Enemies here: {_liste(scene.ennemis)}",
        f"Items within reach: {_liste(scene.objets)}",
        f"Scenery: {_liste(scene.decor, lambda d: f' ({plain(d.action)})' if d.action else '')}",
        f"Companions here: {_liste(scene.compagnons)}",
        f"Player: {plain(joueur.nom)}, {plain(joueur.classe)}, HP {joueur.pv}/{joueur.pv_max}"
        f"{', in the rowboat' if joueur.en_barque else ''}. Ability: {plain(joueur.capacite) or 'none'}",
        f"Player's bag: {_liste(joueur.inventaire)}",
        f"Quests: {'; '.join(plain(q, 200) for q in scene.quetes) or 'none'}",
        f"Known map: {_liste(scene.carte)}",
    ]
    if scene.attente:
        options = ", ".join(plain(o) for o in scene.attente.options)
        lignes.append(
            f"The game is waiting for an answer ({plain(scene.attente.type)}): "
            f"{plain(scene.attente.question, 400)}{f' Options: {options}' if options else ''}"
        )
    return "\n".join(lignes)


def _summarize_events(events: list) -> str:
    return "; ".join(plain(e.get("fact", "")) for e in events[-5:]) or "none"


def read_intention(response: AIMessage) -> Intention | None:
    """L'intention contenue dans la réponse, ou None si elle ne respecte pas le schéma."""
    for call in response.tool_calls[:1]:
        try:
            return Intention.model_validate(call["args"])
        except ValidationError as err:
            logger.warning("intention refusée : %d erreur(s) de schéma", err.error_count())
    return None


async def call_referee(state: InterpretState) -> dict:
    essais = state.get("essais", 0) + 1
    system = SystemMessage(
        content=REFEREE_SYSTEM_PROMPT.format(
            universe_context=plain(state["universe_context"]),
            scene=describe_scene(state["scene"]),
            recent_events=_summarize_events(state.get("recent_events") or []),
        )
    )
    try:
        llm = get_referee_llm().bind_tools([Intention], tool_choice="Intention")
        intention = read_intention(await llm.ainvoke([system, *state["messages"]]))
    except Exception as err:  # noqa: BLE001  panne, quota, réponse rejetée : le jeu a son propre interpréteur
        logger.warning("interprétation impossible : %s", type(err).__name__)
        return {"essais": essais, "erreur": "indisponible"}
    return {"essais": essais, "intention": intention, "erreur": None if intention else "illisible"}
