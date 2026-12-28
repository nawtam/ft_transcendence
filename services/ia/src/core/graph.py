"""Deux graphes : comprendre (avec un second essai si la réponse est illisible) et raconter."""

import src.core.config  # noqa: F401  charge le .env avant les agents

from langgraph.graph import END, StateGraph

from src.agents.narrator import call_narrator
from src.agents.referee import call_referee
from src.core.state import InterpretState, NarrateState

MAX_ESSAIS = 2


def route_referee(state: InterpretState) -> str:
    if state.get("intention") is not None or state.get("essais", 0) >= MAX_ESSAIS:
        return END
    return "referee"


interpret_workflow = StateGraph(InterpretState)
interpret_workflow.add_node("referee", call_referee)
interpret_workflow.set_entry_point("referee")
interpret_workflow.add_conditional_edges("referee", route_referee, {"referee": "referee", END: END})
interpret_graph = interpret_workflow.compile()

narrate_workflow = StateGraph(NarrateState)
narrate_workflow.add_node("narrator", call_narrator)
narrate_workflow.set_entry_point("narrator")
narrate_workflow.add_edge("narrator", END)
narrate_graph = narrate_workflow.compile()
