from django.urls import path

from .views import (
    AgentRunApproveView,
    AgentRunDetailView,
    AgentRunExecuteView,
    AgentRunListCreateView,
    AgentRunRejectView,
)

urlpatterns = [
    path("", AgentRunListCreateView.as_view(), name="run-list-create"),
    path("<uuid:id>/", AgentRunDetailView.as_view(), name="run-detail"),
    path("<uuid:id>/execute/", AgentRunExecuteView.as_view(), name="run-execute"),
    path("<uuid:id>/approve/", AgentRunApproveView.as_view(), name="run-approve"),
    path("<uuid:id>/reject/", AgentRunRejectView.as_view(), name="run-reject"),
]
