from django.db.models import QuerySet
from rest_framework import permissions, viewsets

from agents.models import MCPTool
from .serializers import MCPToolSerializer


class MCPToolViewSet(viewsets.ModelViewSet):
    serializer_class = MCPToolSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self) -> QuerySet[MCPTool]:
        return MCPTool.objects.filter(owner=self.request.user).order_by("-created_at")

    def perform_create(self, serializer: MCPToolSerializer) -> None:
        serializer.save(owner=self.request.user)
