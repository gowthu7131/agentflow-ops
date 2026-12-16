from rest_framework import serializers

from .models import AgentRun, ExecutionStep


class ExecutionStepSerializer(serializers.ModelSerializer):
    tool_name = serializers.CharField(source="tool.name", read_only=True, default=None)
    tool_risk_level = serializers.CharField(
        source="tool.risk_level", read_only=True, default=None
    )
    tool_endpoint_url = serializers.CharField(
        source="tool.endpoint_url", read_only=True, default=None
    )

    class Meta:
        model = ExecutionStep
        fields = (
            "id",
            "step_number",
            "step_type",
            "tool",
            "tool_name",
            "tool_risk_level",
            "tool_endpoint_url",
            "input_payload",
            "output_payload",
            "is_approved",
            "latency_ms",
            "tokens_used",
            "created_at",
        )


class AgentRunSerializer(serializers.ModelSerializer):
    steps = ExecutionStepSerializer(many=True, read_only=True)

    class Meta:
        model = AgentRun
        fields = (
            "id",
            "goal",
            "status",
            "final_output",
            "total_tokens",
            "total_latency_ms",
            "created_at",
            "steps",
        )
        read_only_fields = (
            "id",
            "status",
            "final_output",
            "total_tokens",
            "total_latency_ms",
            "created_at",
            "steps",
        )


class CreateAgentRunSerializer(serializers.Serializer):
    goal = serializers.CharField(min_length=1, max_length=8000)
