import logging

from django.conf import settings
from django.db.models import QuerySet
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .engine import execute_agent_step, resume_agent_run
from .models import AgentRun
from .serializers import AgentRunSerializer, CreateAgentRunSerializer
from .tasks import execute_agent_step_task, resume_agent_run_task

logger = logging.getLogger(__name__)


def _dispatch_execute_run(run_id: str) -> None:
    if getattr(settings, "CELERY_TASK_ALWAYS_EAGER", True):
        execute_agent_step(run_id)
        return
    try:
        execute_agent_step_task.delay(run_id)
    except Exception as exc:
        logger.warning(
            "Celery broker dispatch failed for run %s (%s); executing in-process.",
            run_id,
            exc,
        )
        execute_agent_step(run_id)


def _dispatch_resume_run(run_id: str, approved: bool) -> None:
    if getattr(settings, "CELERY_TASK_ALWAYS_EAGER", True):
        resume_agent_run(run_id, approved=approved)
        return
    try:
        resume_agent_run_task.delay(run_id, approved=approved)
    except Exception as exc:
        logger.warning(
            "Celery broker dispatch failed on resume for run %s (%s); resuming in-process.",
            run_id,
            exc,
        )
        resume_agent_run(run_id, approved=approved)


class AgentRunListCreateView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request) -> Response:
        runs: QuerySet[AgentRun] = (
            AgentRun.objects.filter(owner=request.user)
            .prefetch_related("steps", "steps__tool")
            .order_by("-created_at")
        )
        return Response(AgentRunSerializer(runs, many=True).data)

    def post(self, request: Request) -> Response:
        serializer = CreateAgentRunSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        run = AgentRun.objects.create(
            owner=request.user,
            goal=serializer.validated_data["goal"],
            status=AgentRun.RunStatus.RUNNING,
        )
        _dispatch_execute_run(str(run.id))
        run.refresh_from_db()
        return Response(
            AgentRunSerializer(run).data,
            status=status.HTTP_201_CREATED,
        )


class AgentRunDetailView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request, id: str) -> Response:
        run = get_object_or_404(
            AgentRun.objects.prefetch_related("steps", "steps__tool"),
            id=id,
            owner=request.user,
        )
        return Response(AgentRunSerializer(run).data)


class AgentRunExecuteView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request: Request, id: str) -> Response:
        run = get_object_or_404(AgentRun, id=id, owner=request.user)
        if run.status == AgentRun.RunStatus.FAILED:
            run.status = AgentRun.RunStatus.RUNNING
            run.save(update_fields=["status"])
        _dispatch_execute_run(str(run.id))
        run.refresh_from_db()
        return Response(AgentRunSerializer(run).data)


class AgentRunApproveView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request: Request, id: str) -> Response:
        run = get_object_or_404(AgentRun, id=id, owner=request.user)
        if run.status != AgentRun.RunStatus.AWAITING_APPROVAL:
            return Response(
                {"detail": "Run is not awaiting approval."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        _dispatch_resume_run(str(run.id), approved=True)
        run.refresh_from_db()
        return Response(AgentRunSerializer(run).data)


class AgentRunRejectView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request: Request, id: str) -> Response:
        run = get_object_or_404(AgentRun, id=id, owner=request.user)
        if run.status != AgentRun.RunStatus.AWAITING_APPROVAL:
            return Response(
                {"detail": "Run is not awaiting approval."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        _dispatch_resume_run(str(run.id), approved=False)
        run.refresh_from_db()
        return Response(AgentRunSerializer(run).data)
