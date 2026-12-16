import logging
from typing import Any

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def api_exception_handler(exc: Exception, context: dict[str, Any]) -> Response:
    """Return structured JSON for both DRF and unexpected server exceptions."""
    response = exception_handler(exc, context)
    if response is not None:
        return response

    view = context.get("view")
    view_name = view.__class__.__name__ if view is not None else "unknown"
    logger.exception("Unhandled API exception in %s", view_name, exc_info=exc)
    return Response(
        {
            "detail": "Internal server error.",
            "error": str(exc),
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
