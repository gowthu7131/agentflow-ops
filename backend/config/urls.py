from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request: object) -> JsonResponse:
    return JsonResponse({"status": "ok", "engine": "AgentFlow Ops"})


def api_error_500(_request: object) -> JsonResponse:
    return JsonResponse({"detail": "Internal server error."}, status=500)


handler500 = "config.urls.api_error_500"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/auth/", include("users.urls")),
    path("api/tools/", include("registry.urls")),
    path("api/runs/", include("agents.urls")),
    path("api/observability/", include("observability.urls")),
]
