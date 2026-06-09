from typing import TypedDict, List, Dict, Any
from langgraph.graph import StateGraph, END
import json

from .security_agent import run_security_agent
from .performance_agent import run_performance_agent
from .testing_agent import run_testing_agent
from .architecture_agent import run_architecture_agent
from .refactoring_agent import run_refactoring_agent

class AgentState(TypedDict):
    files: List[Dict[str, Any]]
    intelligence: dict
    use_mock: bool
    findings: List[dict]

def orchestrate_agents(state: AgentState):
    # This acts as a parallel executor, though LangGraph python runs them sequentially or via Send API
    # For simplicity, we just execute them one by one and aggregate state.
    state["findings"].extend(run_security_agent(state["files"], state["intelligence"], state["use_mock"]))
    state["findings"].extend(run_performance_agent(state["files"], state["intelligence"], state["use_mock"]))
    state["findings"].extend(run_testing_agent(state["files"], state["intelligence"], state["use_mock"]))
    state["findings"].extend(run_architecture_agent(state["files"], state["intelligence"], state["use_mock"]))
    state["findings"].extend(run_refactoring_agent(state["files"], state["intelligence"], state["use_mock"]))
    return state

def compile_graph():
    workflow = StateGraph(AgentState)
    workflow.add_node("agents", orchestrate_agents)
    workflow.set_entry_point("agents")
    workflow.add_edge("agents", END)
    return workflow.compile()

app_graph = compile_graph()

def run_multi_agent_analysis(files: List[dict], intelligence: dict, use_mock: bool = True) -> List[dict]:
    initial_state = {
        "files": files,
        "intelligence": intelligence,
        "use_mock": use_mock,
        "findings": []
    }
    result = app_graph.invoke(initial_state)
    return result["findings"]
