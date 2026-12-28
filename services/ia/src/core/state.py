from typing import Annotated, Any, Optional, TypedDict

from langchain_core.messages.base import BaseMessage
from langgraph.graph.message import add_messages

from src.schemas.game_state import Scene, SceneRecit
from src.schemas.intention import Intention


class InterpretState(TypedDict, total=False):
    messages: Annotated[list[BaseMessage], add_messages]
    universe_context: str
    scene: Scene
    recent_events: list[dict[str, Any]]
    intention: Optional[Intention]
    essais: int
    erreur: Optional[str]


class NarrateState(TypedDict, total=False):
    messages: Annotated[list[BaseMessage], add_messages]
    universe_context: str
    scene: SceneRecit
    game_result: dict[str, Any]
    narrator_message: str
