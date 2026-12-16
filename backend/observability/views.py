from django.db.models import Avg, Count, Q, Sum
from rest_framework import permissions
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from agents.models import AgentRun, MCPTool


class MetricsView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request) -> Response:
        runs = AgentRun.objects.filter(owner=request.user)
        agg = runs.aggregate(
            total_runs=Count("id"),
            pending_approvals=Count("id", filter=Q(status=AgentRun.RunStatus.AWAITING_APPROVAL)),
            completed_runs=Count("id", filter=Q(status=AgentRun.RunStatus.COMPLETED)),
            rejected_runs=Count("id", filter=Q(status=AgentRun.RunStatus.REJECTED)),
            failed_runs=Count("id", filter=Q(status=AgentRun.RunStatus.FAILED)),
            total_tokens=Sum("total_tokens"),
            avg_latency_ms=Avg("total_latency_ms"),
        )
        active_tools = MCPTool.objects.filter(owner=request.user, is_active=True).count()
        return Response(
            {
                "total_runs": agg["total_runs"] or 0,
                "pending_approvals": agg["pending_approvals"] or 0,
                "completed_runs": agg["completed_runs"] or 0,
                "rejected_runs": agg["rejected_runs"] or 0,
                "failed_runs": agg["failed_runs"] or 0,
                "total_tokens": agg["total_tokens"] or 0,
                "avg_latency_ms": round(agg["avg_latency_ms"] or 0),
                "active_tools": active_tools,
            }
        )
