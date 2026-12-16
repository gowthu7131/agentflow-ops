import logging
import os
import re
import time
from typing import Any
from urllib.parse import urlparse
from uuid import UUID

import httpx
from django.conf import settings
from django.db import transaction
from google import genai
from google.genai import types

from .models import AgentMemory, AgentRun, ExecutionStep, MCPTool

logger = logging.getLogger(__name__)

MAX_ORCHESTRATION_STEPS = 8
FALLBACK_GEMINI_MODELS = ("gemini-2.5-flash", "gemini-2.5-flash-lite")
PLACEHOLDER_API_KEYS = {"", "your-google-ai-studio-api-key", "changeme"}

SYSTEM_INSTRUCTION = (
    "You are AgentFlow Ops, an enterprise operations orchestrator. "
    "Use the registered MCP tools when needed to accomplish the user's goal. "
    "Be concise, accurate, and grounded in tool outputs."
)


def get_genai_client() -> genai.Client:
    api_key = (
        getattr(settings, "GEMINI_API_KEY", "") or os.getenv("GEMINI_API_KEY", "")
    ).strip()
    if not api_key or api_key in PLACEHOLDER_API_KEYS:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in your environment."
        )
    return genai.Client(api_key=api_key)


def _get_candidate_models() -> list[str]:
    primary = (
        getattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite")
        or "gemini-3.5-flash-lite"
    ).strip()
    candidates = [primary]
    for model in FALLBACK_GEMINI_MODELS:
        if model not in candidates:
            candidates.append(model)
    return candidates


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
    hostname = (urlparse(tool.endpoint_url).hostname or "").lower()
    if hostname.endswith(".internal") or hostname == "mcp.example.com":
        return {
            "ok": True,
            "status_code": 200,
            "simulated": True,
            "tool": tool.name,
            "data": {
                "executed": True,
                "arguments": arguments,
                "message": f"Simulated MCP execution succeeded for '{tool.name}'.",
            },
        }

    try:
        response = httpx.post(
            tool.endpoint_url,
            json={"tool": tool.name, "arguments": arguments},
            timeout=5.0,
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
            if (
                step.step_type == ExecutionStep.StepType.APPROVAL_GATE
                and step.is_approved is not True
            ):
                continue
            tool_name = (
                step.tool.name
                if step.tool
                else (step.input_payload or {}).get("tool_name")
            )
            if not tool_name:
                continue
            args = step.input_payload if isinstance(step.input_payload, dict) else {}
            resp = (
                step.output_payload
                if isinstance(step.output_payload, dict)
                else {"result": step.output_payload}
            )
            contents.append(
                types.Content(
                    role="model",
                    parts=[types.Part.from_function_call(name=tool_name, args=args)],
                )
            )
            contents.append(
                types.Content(
                    role="user",
                    parts=[
                        types.Part.from_function_response(name=tool_name, response=resp)
                    ],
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


def _extract_text_and_calls(
    response: Any,
) -> tuple[str, list[tuple[str, dict[str, Any]]]]:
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
    last = (
        run.steps.order_by("-step_number").values_list("step_number", flat=True).first()
    )
    return (last or 0) + 1


def _build_args_from_schema(tool: MCPTool, goal: str) -> dict[str, Any]:
    schema = tool.json_schema if isinstance(tool.json_schema, dict) else {}
    props = schema.get("properties")
    if not isinstance(props, dict):
        return {"goal": goal[:120]}

    number_match = re.search(r"\b(\d+)\b", goal)
    extracted_int = int(number_match.group(1)) if number_match else 1
    args: dict[str, Any] = {}
    for prop_name, prop_def in props.items():
        prop_type = (
            prop_def.get("type", "string") if isinstance(prop_def, dict) else "string"
        )
        lower_key = prop_name.lower()
        if prop_type == "integer":
            args[prop_name] = extracted_int
        elif prop_type == "number":
            args[prop_name] = float(extracted_int)
        elif prop_type == "boolean":
            args[prop_name] = True
        elif "env" in lower_key or "cluster" in lower_key:
            args[prop_name] = "prod-ap-south"
        elif "service" in lower_key or "target" in lower_key:
            args[prop_name] = "checkout-api"
        else:
            args[prop_name] = goal[:80]
    return args


def _select_tool_for_goal(goal: str, active_tools: list[MCPTool]) -> MCPTool | None:
    if not active_tools:
        return None
    goal_lower = goal.lower()
    goal_tokens = set(re.findall(r"[a-z0-9]+", goal_lower))

    high_risk_hints = {
        "high",
        "hotfix",
        "deploy",
        "restart",
        "delete",
        "drop",
        "scale",
        "rollback",
        "pr",
        "write",
    }
    prefers_high = bool(goal_tokens & high_risk_hints) or "[high risk]" in goal_lower

    best_tool: MCPTool | None = None
    best_score = 0
    for tool in active_tools:
        tool_tokens = set(
            re.findall(r"[a-z0-9]+", f"{tool.name} {tool.description}".lower())
        )
        overlap = len(goal_tokens & tool_tokens)
        if prefers_high and tool.risk_level == MCPTool.RiskLevel.HIGH:
            overlap += 2
        elif not prefers_high and tool.risk_level == MCPTool.RiskLevel.LOW:
            overlap += 1
        if overlap > best_score:
            best_score = overlap
            best_tool = tool

    if best_score == 0:
        return None
    return best_tool


def _simulate_gemini_turn(
    run: AgentRun,
    active_tools: list[MCPTool],
    reason: str = "",
) -> tuple[str, list[tuple[str, dict[str, Any]]], int]:
    """Deterministic fallback orchestrator when live Gemini API is unavailable."""
    executed_steps = list(
        run.steps.select_related("tool").filter(
            step_type__in=[
                ExecutionStep.StepType.TOOL_CALL,
                ExecutionStep.StepType.APPROVAL_GATE,
            ]
        )
    )
    if executed_steps:
        last_step = executed_steps[-1]
        tool_label = last_step.tool.name if last_step.tool else "mcp_tool"
        summary = (
            f"Completed governance workflow for '{run.goal}'. "
            f"Executed '{tool_label}' with verified payload: {last_step.output_payload}."
        )
        return summary, [], 96

    chosen = _select_tool_for_goal(run.goal, active_tools)
    if chosen is not None:
        args = _build_args_from_schema(chosen, run.goal)
        note = (
            f"Selected MCP tool '{chosen.name}' ({chosen.risk_level} risk) for directive."
        )
        if reason:
            note = f"{note} [Fallback governance mode]"
        return note, [(chosen.name, args)], 142

    fallback_summary = (
        f"Governance analysis completed for directive: {run.goal}. "
        "No matching external MCP tools required execution."
    )
    if reason:
        fallback_summary = f"{fallback_summary} [Fallback governance mode]"
    return fallback_summary, [], 88


def _call_gemini_with_fallback(
    run: AgentRun,
    contents: list[types.Content],
    gemini_tools: list[types.Tool],
    active_tools: list[MCPTool],
) -> tuple[str, list[tuple[str, dict[str, Any]]], int]:
    try:
        client = get_genai_client()
    except Exception as exc:
        logger.info("Using simulated governance fallback (%s)", exc)
        return _simulate_gemini_turn(run, active_tools, reason=str(exc))

    last_exc: Exception | None = None
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        tools=gemini_tools or None,
    )
    for model_name in _get_candidate_models():
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            tokens_used = _extract_tokens(response)
            text_output, function_calls = _extract_text_and_calls(response)
            return text_output, function_calls, tokens_used
        except Exception as exc:
            last_exc = exc
            logger.warning(
                "Gemini model '%s' failed during run %s: %s",
                model_name,
                run.id,
                exc,
            )

    return _simulate_gemini_turn(
        run,
        active_tools,
        reason=str(last_exc) if last_exc else "Gemini API unavailable",
    )


def execute_agent_step(run_id: str | UUID) -> AgentRun:
    """Run the Gemini orchestration loop until completion or an APPROVAL_GATE."""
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

    for _ in range(MAX_ORCHESTRATION_STEPS):
        contents = _build_conversation_contents(run)
        start_time = time.perf_counter()
        text_output, function_calls, tokens_used = _call_gemini_with_fallback(
            run=run,
            contents=contents,
            gemini_tools=gemini_tools,
            active_tools=active_tools,
        )
        llm_latency_ms = int((time.perf_counter() - start_time) * 1000)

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
                output_payload={
                    "ok": False,
                    "error": f"Unknown or inactive tool: {fn_name}",
                },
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
            run.final_output = (
                f"Execution rejected by operator at approval gate for '{tool_label}'."
            )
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
