from django.contrib import admin

from .models import AgentMemory, AgentRun, ExecutionStep, MCPTool


@admin.register(MCPTool)
class MCPToolAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "risk_level", "is_active", "created_at")
    list_filter = ("risk_level", "is_active")


@admin.register(AgentRun)
class AgentRunAdmin(admin.ModelAdmin):
    list_display = ("id", "owner", "status", "total_tokens", "total_latency_ms", "created_at")
    list_filter = ("status",)


@admin.register(ExecutionStep)
class ExecutionStepAdmin(admin.ModelAdmin):
    list_display = ("run", "step_number", "step_type", "tool", "is_approved", "latency_ms")
    list_filter = ("step_type", "is_approved")


@admin.register(AgentMemory)
class AgentMemoryAdmin(admin.ModelAdmin):
    list_display = ("id", "owner", "created_at")
