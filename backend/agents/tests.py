from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from agents.engine import execute_agent_step, resume_agent_run
from agents.models import AgentMemory, AgentRun, ExecutionStep, MCPTool

User = get_user_model()


def make_gemini_response(
    text: str | None = None,
    function_calls: list[tuple[str, dict]] | None = None,
    total_tokens: int = 120,
) -> SimpleNamespace:
    parts = []
    if text:
        parts.append(SimpleNamespace(text=text, function_call=None))
    for name, args in function_calls or []:
        parts.append(
            SimpleNamespace(
                text=None,
                function_call=SimpleNamespace(name=name, args=args),
            )
        )
    return SimpleNamespace(
        candidates=[SimpleNamespace(content=SimpleNamespace(parts=parts))],
        function_calls=[
            SimpleNamespace(name=name, args=args)
            for name, args in (function_calls or [])
        ],
        text=text or "",
        usage_metadata=SimpleNamespace(
            total_token_count=total_tokens,
            prompt_token_count=80,
            candidates_token_count=total_tokens - 80,
        ),
    )


class AgentOrchestratorTests(TestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(
            username="ops_engineer",
            email="ops@agentflow.dev",
            password="securepassword123",
        )
        self.low_tool = MCPTool.objects.create(
            owner=self.user,
            name="read_cluster_health",
            description="Read Kubernetes cluster status.",
            endpoint_url="https://mcp.example.com/health",
            json_schema={
                "type": "object",
                "properties": {"cluster": {"type": "string"}},
                "required": ["cluster"],
            },
            risk_level=MCPTool.RiskLevel.LOW,
            is_active=True,
        )
        self.high_tool = MCPTool.objects.create(
            owner=self.user,
            name="restart_production_db",
            description="Restart production PostgreSQL primary node.",
            endpoint_url="https://mcp.example.com/db-restart",
            json_schema={
                "type": "object",
                "properties": {
                    "instance_id": {"type": "string"},
                    "force": {"type": "boolean"},
                },
                "required": ["instance_id"],
            },
            risk_level=MCPTool.RiskLevel.HIGH,
            is_active=True,
        )

    @patch("agents.engine.invoke_mcp_tool")
    @patch("agents.engine.genai.Client")
    def test_low_risk_tool_auto_executes_and_completes(
        self,
        mock_client_cls: MagicMock,
        mock_invoke_tool: MagicMock,
    ) -> None:
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.side_effect = [
            make_gemini_response(
                text="Checking production cluster health first.",
                function_calls=[("read_cluster_health", {"cluster": "prod-us-east"})],
                total_tokens=150,
            ),
            make_gemini_response(
                text="Cluster prod-us-east is healthy (3/3 nodes ready).",
                function_calls=[],
                total_tokens=90,
            ),
        ]
        mock_invoke_tool.return_value = {
            "ok": True,
            "status_code": 200,
            "data": {"nodes_ready": 3, "status": "healthy"},
        }

        run = AgentRun.objects.create(
            owner=self.user,
            goal="Verify prod-us-east cluster health",
            status=AgentRun.RunStatus.RUNNING,
        )
        with self.settings(GEMINI_API_KEY="test-gemini-key"):
            updated_run = execute_agent_step(run.id)

        self.assertEqual(updated_run.status, AgentRun.RunStatus.COMPLETED)
        self.assertEqual(
            updated_run.final_output,
            "Cluster prod-us-east is healthy (3/3 nodes ready).",
        )
        self.assertEqual(updated_run.total_tokens, 240)
        mock_invoke_tool.assert_called_once_with(
            self.low_tool, {"cluster": "prod-us-east"}
        )

        tool_step = updated_run.steps.get(step_type=ExecutionStep.StepType.TOOL_CALL)
        self.assertTrue(tool_step.is_approved)
        self.assertEqual(tool_step.tool, self.low_tool)
        self.assertEqual(tool_step.input_payload, {"cluster": "prod-us-east"})
        self.assertEqual(AgentMemory.objects.filter(owner=self.user).count(), 1)

    @patch("agents.engine.invoke_mcp_tool")
    @patch("agents.engine.genai.Client")
    def test_high_risk_tool_pauses_then_approves_and_resumes(
        self,
        mock_client_cls: MagicMock,
        mock_invoke_tool: MagicMock,
    ) -> None:
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.side_effect = [
            make_gemini_response(
                function_calls=[
                    ("restart_production_db", {"instance_id": "pg-primary-01", "force": True})
                ],
                total_tokens=200,
            ),
            make_gemini_response(
                text="Database pg-primary-01 restarted cleanly.",
                function_calls=[],
                total_tokens=110,
            ),
        ]
        mock_invoke_tool.return_value = {
            "ok": True,
            "status_code": 200,
            "data": {"restarted": True},
        }

        run = AgentRun.objects.create(
            owner=self.user,
            goal="Restart pg-primary-01 database",
            status=AgentRun.RunStatus.RUNNING,
        )
        with self.settings(GEMINI_API_KEY="test-gemini-key"):
            paused_run = execute_agent_step(run.id)

        self.assertEqual(paused_run.status, AgentRun.RunStatus.AWAITING_APPROVAL)
        mock_invoke_tool.assert_not_called()

        gate = paused_run.steps.get(step_type=ExecutionStep.StepType.APPROVAL_GATE)
        self.assertIsNone(gate.is_approved)
        self.assertEqual(gate.tool, self.high_tool)
        self.assertEqual(
            gate.input_payload, {"instance_id": "pg-primary-01", "force": True}
        )

        with self.settings(GEMINI_API_KEY="test-gemini-key"):
            resumed_run = resume_agent_run(paused_run.id, approved=True)

        self.assertEqual(resumed_run.status, AgentRun.RunStatus.COMPLETED)
        self.assertEqual(resumed_run.total_tokens, 310)
        mock_invoke_tool.assert_called_once_with(
            self.high_tool, {"instance_id": "pg-primary-01", "force": True}
        )
        gate.refresh_from_db()
        self.assertTrue(gate.is_approved)

    @patch("agents.engine.invoke_mcp_tool")
    @patch("agents.engine.genai.Client")
    def test_high_risk_tool_rejection_marks_run_rejected(
        self,
        mock_client_cls: MagicMock,
        mock_invoke_tool: MagicMock,
    ) -> None:
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.return_value = make_gemini_response(
            function_calls=[
                ("restart_production_db", {"instance_id": "pg-primary-01"})
            ],
            total_tokens=160,
        )

        run = AgentRun.objects.create(
            owner=self.user,
            goal="Restart pg-primary-01 immediately",
            status=AgentRun.RunStatus.RUNNING,
        )
        with self.settings(GEMINI_API_KEY="test-gemini-key"):
            paused_run = execute_agent_step(run.id)

        self.assertEqual(paused_run.status, AgentRun.RunStatus.AWAITING_APPROVAL)
        rejected_run = resume_agent_run(paused_run.id, approved=False)

        self.assertEqual(rejected_run.status, AgentRun.RunStatus.REJECTED)
        mock_invoke_tool.assert_not_called()
        gate = rejected_run.steps.get(step_type=ExecutionStep.StepType.APPROVAL_GATE)
        self.assertFalse(gate.is_approved)


class GovernanceAPITests(TestCase):
    def setUp(self) -> None:
        self.client = APIClient()

    @patch("agents.engine.invoke_mcp_tool")
    @patch("agents.engine.genai.Client")
    def test_end_to_end_auth_tools_runs_and_observability(
        self,
        mock_client_cls: MagicMock,
        mock_invoke_tool: MagicMock,
    ) -> None:
        # 1. Register user
        reg_resp = self.client.post(
            "/api/auth/register/",
            {
                "username": "alice",
                "email": "alice@agentflow.dev",
                "password": "alicepassword",
            },
            format="json",
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)
        token = reg_resp.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

        # 2. Register HIGH risk tool
        tool_resp = self.client.post(
            "/api/tools/",
            {
                "name": "scale_deployment",
                "description": "Scale Kubernetes deployment replicas",
                "endpoint_url": "https://mcp.example.com/scale",
                "json_schema": {
                    "type": "object",
                    "properties": {"replicas": {"type": "integer"}},
                    "required": ["replicas"],
                },
                "risk_level": "HIGH",
                "is_active": True,
            },
            format="json",
        )
        self.assertEqual(tool_resp.status_code, status.HTTP_201_CREATED)

        # 3. Launch run -> hits APPROVAL_GATE
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        mock_client.models.generate_content.side_effect = [
            make_gemini_response(
                function_calls=[("scale_deployment", {"replicas": 12})],
                total_tokens=180,
            ),
            make_gemini_response(
                text="Scaled deployment to 12 replicas.",
                function_calls=[],
                total_tokens=70,
            ),
        ]
        mock_invoke_tool.return_value = {"ok": True, "replicas": 12}

        with self.settings(GEMINI_API_KEY="test-gemini-key"):
            run_resp = self.client.post(
                "/api/runs/",
                {"goal": "Scale checkout service to 12 replicas"},
                format="json",
            )
            self.assertEqual(run_resp.status_code, status.HTTP_201_CREATED)
            self.assertEqual(run_resp.data["status"], "AWAITING_APPROVAL")
            run_id = run_resp.data["id"]

            # 4. Check metrics while awaiting approval
            metrics_resp = self.client.get("/api/observability/metrics/")
            self.assertEqual(metrics_resp.status_code, status.HTTP_200_OK)
            self.assertEqual(metrics_resp.data["total_runs"], 1)
            self.assertEqual(metrics_resp.data["pending_approvals"], 1)

            # 5. Approve & resume
            approve_resp = self.client.post(f"/api/runs/{run_id}/approve/", format="json")
            self.assertEqual(approve_resp.status_code, status.HTTP_200_OK)
            self.assertEqual(approve_resp.data["status"], "COMPLETED")
            self.assertEqual(approve_resp.data["total_tokens"], 250)

        # 6. Metrics updated
        metrics_after = self.client.get("/api/observability/metrics/")
        self.assertEqual(metrics_after.data["pending_approvals"], 0)
        self.assertEqual(metrics_after.data["total_tokens"], 250)

    def test_health_check_and_seed_demo_command(self) -> None:
        health_resp = self.client.get("/api/health/")
        self.assertEqual(health_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(
            health_resp.json(),
            {"status": "ok", "engine": "AgentFlow Ops"},
        )

        # Idempotent demo seeding
        call_command("seed_demo")
        call_command("seed_demo")

        demo_user = User.objects.get(username="demo@agentflow.io")
        self.assertEqual(MCPTool.objects.filter(owner=demo_user).count(), 3)
        self.assertEqual(AgentRun.objects.filter(owner=demo_user).count(), 2)
        self.assertEqual(
            AgentRun.objects.filter(
                owner=demo_user, status=AgentRun.RunStatus.AWAITING_APPROVAL
            ).count(),
            1,
        )
