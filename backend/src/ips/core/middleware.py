import logging
import re
import time
import uuid
from collections.abc import Sequence

import structlog
from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from ips.errors.exceptions import ErrorCode
from ips.errors.handlers import error_response

REQUEST_ID_HEADER = "X-Request-ID"
REQUEST_ID_PATTERN = re.compile(r"[A-Za-z0-9._-]{1,64}")

log = structlog.get_logger(__name__)


class RequestContextMiddleware:
  """Gives each HTTP request an id, logs one `http_request` line, and answers unhandled
  exceptions with a 500 `ErrorResponse`.

  The 500 is produced here instead of in an `Exception` handler because Starlette runs such
  handlers in ServerErrorMiddleware, outside CORS: the response would miss CORS headers and
  uvicorn would log the traceback a second time. This class must stay inside CORSMiddleware
  (added before it in `create_app`).
  """

  def __init__(self, app: ASGIApp, quiet_path_prefixes: Sequence[str] = ()) -> None:
    self.app = app
    self.quiet_path_prefixes = tuple(quiet_path_prefixes)

  async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
    if scope["type"] != "http":
      await self.app(scope, receive, send)
      return

    request_id = self.resolve_request_id(scope)
    scope.setdefault("state", {})["request_id"] = request_id
    started_at = time.perf_counter()
    status_code = 500
    response_started = False

    async def send_with_request_id(message: Message) -> None:
      nonlocal status_code, response_started
      if message["type"] == "http.response.start":
        response_started = True
        status_code = message["status"]
        MutableHeaders(scope=message)[REQUEST_ID_HEADER] = request_id
      await send(message)

    # Every log call made while handling this request, in any module, gets request_id.
    with structlog.contextvars.bound_contextvars(request_id=request_id):
      try:
        await self.app(scope, receive, send_with_request_id)
      except Exception:
        if response_started:
          raise
        log.exception("unhandled_error", method=scope["method"], path=scope["path"])
        response = error_response(
          500, ErrorCode.INTERNAL_ERROR, "Internal server error", request_id
        )
        await response(scope, receive, send_with_request_id)
      finally:
        self.log_request(scope, status_code, started_at)

  @staticmethod
  def resolve_request_id(scope: Scope) -> str:
    candidate = Headers(scope=scope).get(REQUEST_ID_HEADER)
    if candidate and REQUEST_ID_PATTERN.fullmatch(candidate):
      return candidate
    return uuid.uuid4().hex

  def log_request(self, scope: Scope, status_code: int, started_at: float) -> None:
    path = scope["path"]
    level = logging.DEBUG if path.startswith(self.quiet_path_prefixes) else logging.INFO
    log.log(
      level,
      "http_request",
      method=scope["method"],
      path=path,
      status=status_code,
      duration_ms=round((time.perf_counter() - started_at) * 1000, 1),
    )
