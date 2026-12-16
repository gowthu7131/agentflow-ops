import uuid

from django.conf import settings
from django.db import models
from pgvector.django import VectorField


class MCPTool(models.Model):
    class RiskLevel(models.TextChoices):
        LOW = "LOW", "Low Risk (Auto-Execute)"
        HIGH = "HIGH", "High Risk (Requires Approval)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="mcp_tools",
    )
    name = models.CharField(max_length=120)
    description = models.TextField()
    endpoint_url = models.URLField(max_length=500)
    json_schema = models.JSONField(default=dict)
    risk_level = models.CharField(
        max_length=10,
        choices=RiskLevel.choices,
        default=RiskLevel.LOW,
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["owner", "name"],
                name="unique_tool_name_per_owner",
            )
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.risk_level})"


class AgentRun(models.Model):
    class RunStatus(models.TextChoices):
        RUNNING = "RUNNING", "Running"
        AWAITING_APPROVAL = "AWAITING_APPROVAL", "Awaiting Approval"
        COMPLETED = "COMPLETED", "Completed"
        REJECTED = "REJECTED", "Rejected"
        FAILED = "FAILED", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="agent_runs",
    )
    goal = models.TextField()
    status = models.CharField(
        max_length=24,
        choices=RunStatus.choices,
        default=RunStatus.RUNNING,
    )
    final_output = models.TextField(blank=True, default="")
    total_tokens = models.IntegerField(default=0)
    total_latency_ms = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Run {self.id} [{self.status}]"


class ExecutionStep(models.Model):
    class StepType(models.TextChoices):
        THOUGHT = "THOUGHT", "Thought"
        TOOL_CALL = "TOOL_CALL", "Tool Call"
        APPROVAL_GATE = "APPROVAL_GATE", "Approval Gate"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    run = models.ForeignKey(
        AgentRun,
        on_delete=models.CASCADE,
        related_name="steps",
    )
    step_number = models.IntegerField()
    step_type = models.CharField(max_length=24, choices=StepType.choices)
    tool = models.ForeignKey(
        MCPTool,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="execution_steps",
    )
    input_payload = models.JSONField(default=dict, blank=True)
    output_payload = models.JSONField(default=dict, blank=True)
    is_approved = models.BooleanField(null=True, blank=True)
    latency_ms = models.IntegerField(default=0)
    tokens_used = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["step_number", "created_at"]

    def __str__(self) -> str:
        return f"Step {self.step_number} ({self.step_type}) on {self.run_id}"


class AgentMemory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="agent_memories",
    )
    summary = models.TextField()
    embedding = VectorField(dimensions=768, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Memory {self.id} for {self.owner_id}"
