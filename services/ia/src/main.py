from fastapi import FastAPI

from src.core.graph import interpret_graph, narrate_graph
from src.schemas.game_state import InterpretRequest, InterpretResponse, NarrateRequest, NarrateResponse
from src.utils.helpers import format_messages_history

app = FastAPI()


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "ia",
    }


@app.post("/interpret", response_model=InterpretResponse)
async def interpret_endpoint(request: InterpretRequest):
    final_state = await interpret_graph.ainvoke(
        {
            "messages": format_messages_history(request.messages_history, request.user_message),
            "universe_context": request.universe_context,
            "scene": request.scene,
            "recent_events": request.recent_events,
        }
    )
    return InterpretResponse(intention=final_state.get("intention"), erreur=final_state.get("erreur"))


@app.post("/narrate", response_model=NarrateResponse)
async def narrate_endpoint(request: NarrateRequest):
    final_state = await narrate_graph.ainvoke(
        {
            "messages": format_messages_history(request.messages_history, request.user_message),
            "universe_context": request.universe_context,
            "scene": request.scene,
            "game_result": request.game_result,
        }
    )
    return NarrateResponse(narrator_message=final_state.get("narrator_message", ""))
