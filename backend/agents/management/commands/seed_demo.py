from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from agents.models import AgentMemory, AgentRun, ExecutionStep, MCPTool

User = get_user_model()


class Command(BaseCommand):
    help = "Seed an idempotent demo workspace with MCP tools and sample AgentRuns."

    def handle(self, *args: object, **options: object) -> None:
        with transaction.atomic():
            demo_user, created = User.objects.get_or_create(
                username="demo@agentflow.io",
                defaults={"email": "demo@agentflow.io"},
            )
            if created:
                demo_user.set_password("Demo@1234")
                demo_user.save(update_fields=["password"])
            elif not demo_user.email:
                demo_user.email = "demo@agentflow.io"
                demo_user.save(update_fields=["email"])

            tool_specs = [
                {
                    "name": "query_production_logs",
                    "description": "Query recent error logs and p99 latency metrics from production clusters.",
                    "endpoint_url": "https://mcp.agentflow.internal/logs/query",
                    "risk_level": MCPTool.RiskLevel.LOW,
                    "json_schema": {
                        "type": "object",
                        "properties": {
                            "service": {
                                "type": "string",
                                "description": "Target microservice name",
                            },
                            "window_minutes": {
                                "type": "integer",
                                "description": "Lookback window in minutes",
                            },
                        },
                        "required": ["service"],
                    },
                },
                {
                    "name": "fetch_compliance_policy",
                    "description": "Retrieve active SOC2 and deployment governance policies for a production service.",
                    "endpoint_url": "https://mcp.agentflow.internal/policy/fetch",
                    "risk_level": MCPTool.RiskLevel.LOW,
                    "json_schema": {
                        "type": "object",
                        "properties": {
                            "environment": {
                                "type": "string",
                                "description": "Target environment (e.g. prod-ap-south)",
                            }
                        },
                        "required": ["environment"],
                    },
                },
                {
                    "name": "deploy_hotfix_pr",
                    "description": "Merge and roll out a hotfix pull request to production Kubernetes workloads.",
                    "endpoint_url": "https://mcp.agentflow.internal/deployments/hotfix",
                    "risk_level": MCPTool.RiskLevel.HIGH,
                    "json_schema": {
                        "type": "object",
                        "properties": {
                            "pr_number": {"type": "integer"},
                            "cluster": {"type": "string"},
                            "rollback_on_error": {"type": "boolean"},
                        },
                        "required": ["pr_number", "cluster"],
                    },
                },
            ]

            tools_by_name: dict[str, MCPTool] = {}
            for spec in tool_specs:
                tool, _ = MCPTool.objects.get_or_create(
                    owner=demo_user,
                    name=spec["name"],
                    defaults={
                        "description": spec["description"],
                        "endpoint_url": spec["endpoint_url"],
                        "risk_level": spec["risk_level"],
                        "json_schema": spec["json_schema"],
                        "is_active": True,
                    },
                )
                tools_by_name[tool.name] = tool

            if not AgentRun.objects.filter(owner=demo_user).exists():
                completed_run = AgentRun.objects.create(
                    owner=demo_user,
                    goal="Audit production checkout-api logs and verify SOC2 policy compliance.",
                    status=AgentRun.RunStatus.COMPLETED,
                    final_output=(
                        "checkout-api is healthy (p99=118ms, error_rate=0.02%). "
                        "SOC2 change-freeze and dual-approval policy is active on prod-ap-south."
                    ),
                    total_tokens=412,
                    total_latency_ms=640,
                )
                ExecutionStep.objects.create(
                    run=completed_run,
                    step_number=1,
                    step_type=ExecutionStep.StepType.THOUGHT,
                    input_payload={"goal": completed_run.goal},
                    output_payload={
                        "text": "Querying checkout-api telemetry and fetching active SOC2 policy."
                    },
                    latency_ms=180,
                    tokens_used=128,
                )
                ExecutionStep.objects.create(
                    run=completed_run,
                    step_number=2,
                    step_type=ExecutionStep.StepType.TOOL_CALL,
                    tool=tools_by_name["query_production_logs"],
                    input_payload={"service": "checkout-api", "window_minutes": 60},
                    output_payload={
                        "ok": True,
                        "status_code": 200,
                        "data": {"p99_ms": 118, "error_rate": 0.0002, "status": "healthy"},
                    },
                    is_approved=True,
                    latency_ms=215,
                    tokens_used=142,
                )
                ExecutionStep.objects.create(
                    run=completed_run,
                    step_number=3,
                    step_type=ExecutionStep.StepType.TOOL_CALL,
                    tool=tools_by_name["fetch_compliance_policy"],
                    input_payload={"environment": "prod-ap-south"},
                    output_payload={
                        "ok": True,
                        "status_code": 200,
                        "data": {"policy": "SOC2-HITL-ENFORCED", "high_risk_gate": True},
                    },
                    is_approved=True,
                    latency_ms=245,
                    tokens_used=142,
                )
                AgentMemory.objects.create(
                    owner=demo_user,
                    summary="Audit checkout-api: p99=118ms, SOC2-HITL-ENFORCED active on prod-ap-south.",
                )

                pending_run = AgentRun.objects.create(
                    owner=demo_user,
                    goal="Investigate payment-worker spike and deploy hotfix PR #482 to prod-ap-south.",
                    status=AgentRun.RunStatus.AWAITING_APPROVAL,
                    total_tokens=294,
                    total_latency_ms=390,
                )
                ExecutionStep.objects.create(
                    run=pending_run,
                    step_number=1,
                    step_type=ExecutionStep.StepType.TOOL_CALL,
                    tool=tools_by_name["query_production_logs"],
                    input_payload={"service": "payment-worker", "window_minutes": 15},
                    output_payload={
                        "ok": True,
                        "status_code": 200,
                        "data": {"timeouts": 14, "recommended_pr": 482},
                    },
                    is_approved=True,
                    latency_ms=190,
                    tokens_used=134,
                )
                ExecutionStep.objects.create(
                    run=pending_run,
                    step_number=2,
                    step_type=ExecutionStep.StepType.APPROVAL_GATE,
                    tool=tools_by_name["deploy_hotfix_pr"],
                    input_payload={
                        "pr_number": 482,
                        "cluster": "prod-ap-south",
                        "rollback_on_error": True,
                    },
                    output_payload={
                        "status": "pending",
                        "message": "Human approval required before invoking deploy_hotfix_pr.",
                    },
                    is_approved=None,
                    latency_ms=200,
                    tokens_used=160,
                )

        self.stdout.write(
            self.style.SUCCESS(
                "Demo seed complete (demo@agentflow.io / Demo@1234)."
            )
        )
