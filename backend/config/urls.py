from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request: object) -> JsonResponse:
    return JsonResponse({"status": "ok", "engine": "AgentFlow Ops"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/auth/", include("users.urls")),
    path("api/tools/", include("registry.urls")),
    path("api/runs/", include("agents.urls")),
    path("api/observability/", include("observability.urls")),
]
