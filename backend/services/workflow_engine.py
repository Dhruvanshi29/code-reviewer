from __future__ import annotations

import time

from fastapi.responses import StreamingResponse

from models import FileEntry
from agents.orchestrator import run_multi_agent_analysis
from platform_db import session_scope
from services.patch_verifier import verify_patch_safety
from services.job_service import submit_job
from services.platform_persistence import (
    add_workflow_step,
    create_workflow,
    get_workflow,
    list_workflow_steps,
    serialize_workflow,
    update_workflow,
    update_workflow_step,
)
from services.release_readiness import ReleaseReadinessEngine


WORKFLOW_TEMPLATES = {
    "pr_review_swarm": [
        ("Collect repository context", False),
        ("Run review swarm", False),
        ("Prepare triage summary", False),
    ],
    "auto_fix_verifier": [
        ("Review proposed fix", False),
        ("Approval gate", True),
        ("Verify patch safety", False),
    ],
    "release_captain": [
        ("Gather release readiness data", False),
        ("Approval gate", True),
        ("Prepare release decision", False),
    ],
}

TERMINAL_WORKFLOW_STATUSES = {"completed", "rejected", "failed"}


def _create_workflow_instance(workflow_type: str, repository_key: str, files: list[FileEntry], context: dict) -> str:
    requires_approval = any(step[1] for step in WORKFLOW_TEMPLATES[workflow_type])
    workflow_context = {**context, "files": [file.model_dump() for file in files]}
    with session_scope() as session:
        workflow = create_workflow(session, workflow_type, repository_key, workflow_context, requires_approval)
        for order_index, (name, approval_required) in enumerate(WORKFLOW_TEMPLATES[workflow_type], start=1):
            status = "waiting_approval" if approval_required and order_index == 2 else "pending"
            add_workflow_step(
                session,
                workflow.id,
                name,
                order_index,
                approval_required=approval_required,
                status=status if approval_required else ("running" if order_index == 1 else "pending"),
            )
        return workflow.id


def start_workflow(workflow_type: str, repository_key: str, files: list[FileEntry], context: dict, async_run: bool) -> str:
    workflow_id = _create_workflow_instance(workflow_type, repository_key, files, context)

    if async_run:
        submit_job("workflow", repository_key, lambda _job_id: run_workflow(workflow_id, files, context))
    else:
        run_workflow(workflow_id, files, context)
    return workflow_id


def run_workflow(workflow_id: str, files: list[FileEntry], context: dict) -> dict:
    with session_scope() as session:
        workflow = get_workflow(session, workflow_id)
        if workflow is None:
            raise ValueError(f"Workflow {workflow_id} not found")
        steps = list_workflow_steps(session, workflow_id)
        update_workflow(session, workflow_id, status="running")
        update_workflow_step(session, steps[0].id, status="completed", details={"files": len(files)})
        if len(steps) > 1 and not steps[1].approval_required:
            update_workflow_step(session, steps[1].id, status="running", details={"started": True})
        if workflow.workflow_type == "auto_fix_verifier":
            update_workflow_step(session, steps[1].id, status="waiting_approval", details={"gate": "manual approval"})
            update_workflow(session, workflow_id, status="waiting_approval")
            return {"workflow_id": workflow_id, "status": "waiting_approval"}
        if workflow.workflow_type == "release_captain":
            update_workflow_step(session, steps[1].id, status="waiting_approval", details={"gate": "release approval"})
            update_workflow(session, workflow_id, status="waiting_approval")
            return {"workflow_id": workflow_id, "status": "waiting_approval"}

    result = _execute_post_approval(workflow_id, files, context, approved=True)
    return result


def approve_workflow(workflow_id: str, approved: bool, approver: str, comment: str) -> dict:
    return _execute_post_approval(
        workflow_id,
        [],
        {"approver": approver, "comment": comment},
        approved=approved,
    )


def rerun_workflow(workflow_id: str, action: str, approver: str, comment: str, async_run: bool) -> str:
    with session_scope() as session:
        workflow = get_workflow(session, workflow_id)
        if workflow is None:
            raise ValueError(f"Workflow {workflow_id} not found")
        if workflow.status not in {"rejected", "failed"}:
            raise ValueError(f"Workflow {workflow_id} is not eligible for {action}")
        files = [FileEntry(**item) for item in workflow.context.get("files", [])]
        context = {
            **workflow.context,
            "rerun_action": action,
            "rerun_from_workflow_id": workflow_id,
            "rerun_comment": comment,
            "rerun_approver": approver,
        }
        repository_key = workflow.repository_key
        workflow_type = workflow.workflow_type

    new_workflow_id = _create_workflow_instance(workflow_type, repository_key, files, context)
    if async_run:
        submit_job("workflow", repository_key, lambda _job_id: run_workflow(new_workflow_id, files, context))
    else:
        run_workflow(new_workflow_id, files, context)
    return new_workflow_id


def _execute_post_approval(workflow_id: str, files: list[FileEntry], context: dict, approved: bool) -> dict:
    with session_scope() as session:
        workflow = get_workflow(session, workflow_id)
        if workflow is None:
            raise ValueError(f"Workflow {workflow_id} not found")
        steps = list_workflow_steps(session, workflow_id)
        approval_step = next((step for step in steps if step.approval_required), None)

        effective_files = files or [FileEntry(**item) for item in workflow.context.get("files", [])]

        if approval_step is not None:
            update_workflow_step(
                session,
                approval_step.id,
                status="completed" if approved else "rejected",
                details={"approval": approved, **context},
            )
            if not approved:
                update_workflow(session, workflow_id, status="rejected", result={"approved": False, **context})
                return {"workflow_id": workflow_id, "status": "rejected"}

        if workflow.workflow_type == "pr_review_swarm":
            update_workflow_step(session, steps[1].id, status="completed", details={"agent_count": 5})
            findings = run_multi_agent_analysis([file.model_dump() for file in effective_files], context, True)
            update_workflow_step(session, steps[2].id, status="running", details={"findings_count": len(findings)})
            final_result = {"findings": findings, "summary": f"Collected {len(findings)} swarm findings."}
        elif workflow.workflow_type == "auto_fix_verifier":
            patch = workflow.context.get("patch") or context.get("patch", "")
            update_workflow_step(session, steps[2].id, status="running", details={"patch_length": len(patch)})
            final_result = verify_patch_safety(patch)
        else:
            update_workflow_step(session, steps[2].id, status="running", details={"files": len(effective_files)})
            readiness = ReleaseReadinessEngine.calculate_readiness(effective_files)
            final_result = {"release_readiness": readiness, "summary": f"Release status: {readiness['status']}"}

        terminal_step = steps[-1]
        update_workflow_step(session, terminal_step.id, status="completed", details=final_result)
        update_workflow(session, workflow_id, status="completed", result=final_result, requires_approval=False)
        return final_result


def get_workflow_response(workflow_id: str):
    with session_scope() as session:
        workflow = get_workflow(session, workflow_id)
        if workflow is None:
            return None
        steps = list_workflow_steps(session, workflow_id)
        return serialize_workflow(workflow, steps)


def stream_workflow(workflow_id: str) -> StreamingResponse:
    def event_stream():
        last_payload = None
        while True:
            response = get_workflow_response(workflow_id)
            if response is None:
                yield "event: error\ndata: {\"message\":\"workflow not found\"}\n\n"
                break
            payload = response.model_dump_json()
            if payload != last_payload:
                yield f"data: {payload}\n\n"
                last_payload = payload
            if response.status in TERMINAL_WORKFLOW_STATUSES:
                break
            time.sleep(0.5)
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
