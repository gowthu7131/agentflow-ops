import os
import time
from typing import Any
from uuid import UUID

import httpx
from django.conf import settings
from django.db import transaction
from google import genai
from google.genai import types

from .models import AgentMemory, AgentRun, ExecutionStep, MCPTool

MAX_ORCHESTRATION_STEPS = 8

SYSTEM_INSTRUCTION = (
    "You are AgentFlow Ops, an enterprise operations orchestrator. "
    "Use the registered MCP tools when needed to accomplish the user's goal. "
    "Be concise, accurate, and grounded in tool outputs."
)


def get_genai_client() -> genai.Client:
    api_key = getattr(settings, "GEMINI_API_KEY", "") or os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in your environment."
        )
    return genai.Client(api_key=api_key)


def build_gemini_tools(tools: list[MCPTool]) -> list[types.Tool]:
    declarations: list[types.FunctionDeclaration] = []
    for tool in tools:
        schema = (
            tool.json_schema
            if isinstance(tool.json_schema, dict) and tool.json_schema
            else {"type": "object", "properties": {}}
        )
        declarations.append(
            types.FunctionDeclaration(
                name=tool.name,
                description=tool.description,
                parameters_json_schema=schema,
            )
        )
    return [types.Tool(function_declarations=declarations)] if declarations else []


def invoke_mcp_tool(tool: MCPTool, arguments: dict[str, Any]) -> dict[str, Any]:
    """Execute an MCP tool via HTTP POST and return a structured JSON payload."""
    try:
        response = httpx.post(
            tool.endpoint_url,
            json={"tool": tool.name, "arguments": arguments},
            timeout=10.0,
        )
        try:
            body: Any = response.json()
        except ValueError:
            body = response.text
        return {
            "ok": response.is_success,
            "status_code": response.status_code,
            "data": body,
        }
    except httpx.HTTPError as exc:
        return {
            "ok": False,
            "error": str(exc),
            "endpoint_url": tool.endpoint_url,
            "arguments": arguments,
        }


def _build_conversation_contents(run: AgentRun) -> list[types.Content]:
    contents: list[types.Content] = [
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=run.goal)],
        )
    ]
    for step in run.steps.select_related("tool").order_by("step_number", "created_at"):
        if step.step_type == ExecutionStep.StepType.THOUGHT:
            text = (step.output_payload or {}).get("text", "")
            if text:
                contents.append(
                    types.Content(
                        role="model",
                        parts=[types.Part.from_text(text=str(text))],
                    )
                )
        elif step.step_type in (
            ExecutionStep.StepType.TOOL_CALL,
            ExecutionStep.StepType.APPROVAL_GATE,
        ):
            if step.step_type == ExecutionStep.StepType.APPROVAL_GATE and step.is_approved is not True:
                continue
            tool_name = step.tool.name if step.tool else (step.input_payload or {}).get("tool_name")
            if not tool_name:
                continue
            args = step.input_payload if isinstance(step.input_payload, dict) else {}
            resp = step.output_payload if isinstance(step.output_payload, dict) else {"result": step.output_payload}
            contents.append(
                types.Content(
                    role="model",
                    parts=[types.Part.from_function_call(name=tool_name, args=args)],
                )
            )
            contents.append(
                types.Content(
                    role="user",
                    parts=[types.Part.from_function_response(name=tool_name, response=resp)],
                )
            )
    return contents


def _extract_tokens(response: Any) -> int:
    usage = getattr(response, "usage_metadata", None)
    if usage is None:
        return 0
    total = getattr(usage, "total_token_count", None)
    if isinstance(total, int):
        return total
    prompt_tokens = getattr(usage, "prompt_token_count", 0) or 0
    candidate_tokens = getattr(usage, "candidates_token_count", 0) or 0
    return int(prompt_tokens) + int(candidate_tokens)


def _extract_text_and_calls(response: Any) -> tuple[str, list[tuple[str, dict[str, Any]]]]:
    text_parts: list[str] = []
    calls: list[tuple[str, dict[str, Any]]] = []

    candidates = getattr(response, "candidates", None) or []
    if candidates:
        content = getattr(candidates[0], "content", None)
        parts = getattr(content, "parts", None) or []
        for part in parts:
            part_text = getattr(part, "text", None)
            if part_text:
                text_parts.append(str(part_text))
            fn_call = getattr(part, "function_call", None)
            if fn_call is not None:
                name = getattr(fn_call, "name", "")
                args = getattr(fn_call, "args", None) or {}
                calls.append((str(name), dict(args)))

    if not calls:
        raw_calls = getattr(response, "function_calls", None) or []
        for fn_call in raw_calls:
            name = getattr(fn_call, "name", "")
            args = getattr(fn_call, "args", None) or {}
            calls.append((str(name), dict(args)))

    if not text_parts:
        raw_text = getattr(response, "text", None)
        if raw_text:
            text_parts.append(str(raw_text))

    return "\n".join(text_parts).strip(), calls


def _next_step_number(run: AgentRun) -> int:
    last = run.steps.order_by("-step_number").values_list("step_number", flat=True).first()
    return (last or 0) + 1


def execute_agent_step(run_id: str | UUID) -> AgentRun:
    """Run the Gemini 3.5 Flash Lite orchestration loop until completion or an APPROVAL_GATE."""
    run = AgentRun.objects.select_related("owner").get(id=run_id)
    if run.status in (
        AgentRun.RunStatus.COMPLETED,
        AgentRun.RunStatus.REJECTED,
        AgentRun.RunStatus.FAILED,
        AgentRun.RunStatus.AWAITING_APPROVAL,
    ):
        return run

    active_tools = list(
        MCPTool.objects.filter(owner=run.owner, is_active=True).order_by("name")
    )
    tool_map = {tool.name: tool for tool in active_tools}
    gemini_tools = build_gemini_tools(active_tools)
    model_name = getattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite")

    try:
        client = get_genai_client()
    except Exception as exc:
        run.status = AgentRun.RunStatus.FAILED
        run.final_output = str(exc)
        run.save(update_fields=["status", "final_output"])
        return run

    for _ in range(MAX_ORCHESTRATION_STEPS):
        contents = _build_conversation_contents(run)
        start_time = time.perf_counter()
        try:
            config = types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                tools=gemini_tools or None,
            )
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
        except Exception as exc:
            elapsed_ms = int((time.perf_counter() - start_time) * 1000)
            run.total_latency_ms += elapsed_ms
            run.status = AgentRun.RunStatus.FAILED
            run.final_output = f"LLM orchestration error: {exc}"
            run.save(update_fields=["status", "final_output", "total_latency_ms"])
            return run

        llm_latency_ms = int((time.perf_counter() - start_time) * 1000)
        tokens_used = _extract_tokens(response)
        text_output, function_calls = _extract_text_and_calls(response)

        if not function_calls:
            step_num = _next_step_number(run)
            ExecutionStep.objects.create(
                run=run,
                step_number=step_num,
                step_type=ExecutionStep.StepType.THOUGHT,
                input_payload={"goal": run.goal},
                output_payload={"text": text_output or "Task completed."},
                latency_ms=llm_latency_ms,
                tokens_used=tokens_used,
            )
            run.total_tokens += tokens_used
            run.total_latency_ms += llm_latency_ms
            run.final_output = text_output or "Task completed."
            run.status = AgentRun.RunStatus.COMPLETED
            run.save(
                update_fields=[
                    "total_tokens",
                    "total_latency_ms",
                    "final_output",
                    "status",
                ]
            )
            AgentMemory.objects.create(
                owner=run.owner,
                summary=f"Goal: {run.goal[:200]} | Outcome: {run.final_output[:400]}",
            )
            return run

        if text_output:
            ExecutionStep.objects.create(
                run=run,
                step_number=_next_step_number(run),
                step_type=ExecutionStep.StepType.THOUGHT,
                input_payload={"goal": run.goal},
                output_payload={"text": text_output},
                latency_ms=0,
                tokens_used=0,
            )

        fn_name, fn_args = function_calls[0]
        tool = tool_map.get(fn_name)

        if tool is None:
            ExecutionStep.objects.create(
                run=run,
                step_number=_next_step_number(run),
                step_type=ExecutionStep.StepType.TOOL_CALL,
                input_payload={"tool_name": fn_name, "arguments": fn_args},
                output_payload={"ok": False, "error": f"Unknown or inactive tool: {fn_name}"},
                is_approved=False,
                latency_ms=llm_latency_ms,
                tokens_used=tokens_used,
            )
            run.total_tokens += tokens_used
            run.total_latency_ms += llm_latency_ms
            run.save(update_fields=["total_tokens", "total_latency_ms"])
            continue

        if tool.risk_level == MCPTool.RiskLevel.HIGH:
            with transaction.atomic():
                ExecutionStep.objects.create(
                    run=run,
                    step_number=_next_step_number(run),
                    step_type=ExecutionStep.StepType.APPROVAL_GATE,
                    tool=tool,
                    input_payload=fn_args,
                    output_payload={
                        "status": "pending",
                        "message": f"Human approval required before invoking {tool.name}.",
                    },
                    is_approved=None,
                    latency_ms=llm_latency_ms,
                    tokens_used=tokens_used,
                )
                run.total_tokens += tokens_used
                run.total_latency_ms += llm_latency_ms
                run.status = AgentRun.RunStatus.AWAITING_APPROVAL
                run.save(update_fields=["total_tokens", "total_latency_ms", "status"])
            return run

        # LOW risk tool: auto-execute immediately
        tool_start = time.perf_counter()
        tool_result = invoke_mcp_tool(tool, fn_args)
        tool_latency_ms = int((time.perf_counter() - tool_start) * 1000)
        step_latency = llm_latency_ms + tool_latency_ms

        ExecutionStep.objects.create(
            run=run,
            step_number=_next_step_number(run),
            step_type=ExecutionStep.StepType.TOOL_CALL,
            tool=tool,
            input_payload=fn_args,
            output_payload=tool_result,
            is_approved=True,
            latency_ms=step_latency,
            tokens_used=tokens_used,
        )
        run.total_tokens += tokens_used
        run.total_latency_ms += step_latency
        run.save(update_fields=["total_tokens", "total_latency_ms"])

    run.status = AgentRun.RunStatus.FAILED
    run.final_output = f"Exceeded maximum orchestration steps ({MAX_ORCHESTRATION_STEPS})."
    run.save(update_fields=["status", "final_output"])
    return run


def resume_agent_run(run_id: str | UUID, approved: bool) -> AgentRun:
    """Resume or reject an AgentRun paused at a HIGH-risk APPROVAL_GATE."""
    run = AgentRun.objects.select_related("owner").get(id=run_id)
    if run.status != AgentRun.RunStatus.AWAITING_APPROVAL:
        raise ValueError("AgentRun is not awaiting approval.")

    gate_step = (
        run.steps.select_related("tool")
        .filter(
            step_type=ExecutionStep.StepType.APPROVAL_GATE,
            is_approved__isnull=True,
        )
        .order_by("-step_number")
        .first()
    )
    if gate_step is None:
        raise ValueError("No pending APPROVAL_GATE step found for this run.")

    if not approved:
        with transaction.atomic():
            gate_step.is_approved = False
            gate_step.output_payload = {
                "status": "rejected",
                "message": "Action rejected by human reviewer.",
            }
            gate_step.save(update_fields=["is_approved", "output_payload"])
            tool_label = gate_step.tool.name if gate_step.tool else "unknown tool"
            run.status = AgentRun.RunStatus.REJECTED
            run.final_output = f"Execution rejected by operator at approval gate for '{tool_label}'."
            run.save(update_fields=["status", "final_output"])
        return run

    tool_start = time.perf_counter()
    if gate_step.tool is not None:
        args = gate_step.input_payload if isinstance(gate_step.input_payload, dict) else {}
        tool_result = invoke_mcp_tool(gate_step.tool, args)
    else:
        tool_result = {"ok": False, "error": "Tool reference missing on approval gate."}
    exec_ms = int((time.perf_counter() - tool_start) * 1000)

    with transaction.atomic():
        gate_step.is_approved = True
        gate_step.output_payload = tool_result
        gate_step.latency_ms += exec_ms
        gate_step.save(update_fields=["is_approved", "output_payload", "latency_ms"])

        run.total_latency_ms += exec_ms
        run.status = AgentRun.RunStatus.RUNNING
        run.save(update_fields=["total_latency_ms", "status"])

    return execute_agent_step(run.id)
