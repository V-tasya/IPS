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
  """Wraps every HTTP request and does three things:

  - gives it an id (header `X-Request-ID`)
  - writes one log line at the end
  - on an unexpected crash returns a JSON 500 instead of a blank error
  """

  def __init__(self, app: ASGIApp, quiet_path_prefixes: Sequence[str] = ()) -> None:
    self.app = app
    self.quiet_path_prefixes = tuple(quiet_path_prefixes)

  async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
    # WebSockets and anything else pass through untouched.
    if scope["type"] != "http":
      await self.app(scope, receive, send)
      return

    request_id = self.resolve_request_id(scope)
    scope.setdefault("state", {})["request_id"] = request_id
    started_at = time.perf_counter()
    status_code = 500
    response_started = False

    # Adds the id to the response and remembers its status for the log line.
    async def send_with_request_id(message: Message) -> None:
      nonlocal status_code, response_started
      if message["type"] == "http.response.start":
        response_started = True
        status_code = message["status"]
        MutableHeaders(scope=message)[REQUEST_ID_HEADER] = request_id
      await send(message)

    # Any log written while handling this request includes the id.
    with structlog.contextvars.bound_contextvars(request_id=request_id):
      try:
        await self.app(scope, receive, send_with_request_id)
      except Exception:
        # Headers already went out, so the response can no longer be replaced.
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
    # Keep the client's id only when it is short and plain. Otherwise make a new one.
    candidate = Headers(scope=scope).get(REQUEST_ID_HEADER)
    if candidate and REQUEST_ID_PATTERN.fullmatch(candidate):
      return candidate
    return uuid.uuid4().hex

  def log_request(self, scope: Scope, status_code: int, started_at: float) -> None:
    path = scope["path"]
    # Health checks are DEBUG, so they do not fill the log.
    level = logging.DEBUG if path.startswith(self.quiet_path_prefixes) else logging.INFO
    log.log(
      level,
      "http_request",
      method=scope["method"],
      path=path,
      status=status_code,
      duration_ms=round((time.perf_counter() - started_at) * 1000, 1),
    )
