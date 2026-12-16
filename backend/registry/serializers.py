import re
from rest_framework import serializers

from agents.models import MCPTool


class MCPToolSerializer(serializers.ModelSerializer):
    class Meta:
        model = MCPTool
        fields = (
            "id",
            "name",
            "description",
            "endpoint_url",
            "json_schema",
            "risk_level",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not re.match(r"^[a-zA-Z_][a-zA-Z0-9_-]{0,63}$", cleaned):
            raise serializers.ValidationError(
                "Tool name must start with a letter or underscore and contain only letters, numbers, underscores, or hyphens."
            )
        return cleaned

    def validate_json_schema(self, value: object) -> dict:
        if not isinstance(value, dict):
            raise serializers.ValidationError("json_schema must be a JSON object.")
        return value
