from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage

from src.core.config import GROQ_API_KEY, GROQ_MODEL, MAX_OUTPUT_TOKENS, MODEL_OPTIONS
from src.core.state import NarrateState
from src.prompts.templates import NARRATOR_SYSTEM_PROMPT
from src.schemas.game_state import SceneRecit
from src.utils.helpers import plain

_narrator_llm: ChatGroq | None = None


def get_narrator_llm() -> ChatGroq:
    global _narrator_llm
    if _narrator_llm is None:
        if not GROQ_API_KEY:
            raise RuntimeError("GROQ_API_KEY not found — check your .env file")
        _narrator_llm = ChatGroq(
            model=GROQ_MODEL,
            temperature=0.7,
            api_key=GROQ_API_KEY,
            max_tokens=MAX_OUTPUT_TOKENS,
            timeout=20,
            **MODEL_OPTIONS,
        )
    return _narrator_llm


def describe_scene(scene: SceneRecit) -> str:
    texte = f"Place: {plain(scene.lieu)}. Mood: {plain(scene.ambiance, 300)}"
    if scene.pnj and scene.pnj.nom:
        texte += f"\nSpeaking: {plain(scene.pnj.nom)}. Voice: {plain(scene.pnj.voix, 200)}. Character: {plain(scene.pnj.caractere, 300)}"
    return texte


async def call_narrator(state: NarrateState) -> dict:
    system = SystemMessage(
        content=NARRATOR_SYSTEM_PROMPT.format(
            universe_context=plain(state["universe_context"]),
            scene=describe_scene(state["scene"]),
            game_result=plain(state["game_result"], 3000),
        )
    )
    response = await get_narrator_llm().ainvoke([system, *state["messages"]])
    return {"messages": [response], "narrator_message": str(response.content)}
