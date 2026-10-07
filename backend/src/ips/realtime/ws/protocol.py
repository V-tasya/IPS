import logging

import structlog
from pydantic import TypeAdapter, ValidationError

from ips.errors.exceptions import AppError, ErrorCode
from ips.errors.handlers import STATUS_BY_CODE
from ips.errors.schemas import FieldError
from ips.realtime.ws.hub import Connection, WebSocketHub
from ips.realtime.ws.schemas import (
  ClientMessage,
  ClientMessageBase,
  ErrorMessage,
  PingMessage,
  PongMessage,
  ServerMessageBase,
  SubscribeMessage,
  SubscriptionsMessage,
  UnsubscribeMessage,
)

TAG_ERRORS = frozenset({"union_tag_invalid", "union_tag_not_found"})

client_messages: TypeAdapter[ClientMessage] = TypeAdapter(ClientMessage)

log = structlog.get_logger(__name__)


def handle(text: str, connection: Connection, hub: WebSocketHub) -> ServerMessageBase:
  """Answer one text frame from the client. Expected errors become an `ErrorMessage`."""
  try:
    message = client_messages.validate_json(text)
  except ValidationError as exc:
    request_id = request_id_of(text)
    details = message_errors(exc)
    log.debug(
      "ws_validation_error", request_id=request_id, fields=[detail.field for detail in details]
    )
    return ErrorMessage(
      request_id=request_id,
      code=ErrorCode.VALIDATION_ERROR,
      message="Message validation failed",
      details=details,
    )

  try:
    return dispatch(message, connection, hub)
  except AppError as exc:
    level = logging.ERROR if STATUS_BY_CODE[exc.code] >= 500 else logging.DEBUG
    log.log(
      level,
      "ws_app_error",
      request_id=message.id,
      code=exc.code,
      detail=exc.message,
      context=exc.context,
    )
    return ErrorMessage(request_id=message.id, code=exc.code, message=exc.message)


def dispatch(
  message: ClientMessage, connection: Connection, hub: WebSocketHub
) -> ServerMessageBase:
  match message:
    case SubscribeMessage(topics=topics):
      hub.subscribe(connection, topics)
      return SubscriptionsMessage(request_id=message.id, topics=sorted(connection.topics))
    case UnsubscribeMessage(topics=topics):
      hub.unsubscribe(connection, topics)
      return SubscriptionsMessage(request_id=message.id, topics=sorted(connection.topics))
    case PingMessage():
      return PongMessage(request_id=message.id)


# A message that failed validation can still carry a valid id, so the client can match the error.
def request_id_of(text: str) -> str | None:
  try:
    return ClientMessageBase.model_validate_json(text).id
  except ValidationError:
    return None


# Pydantic puts the message type first: ("subscribe", "topics", 0) becomes "topics.0". Errors
# about the type itself have no location, so they are reported on "type".
def message_errors(exc: ValidationError) -> list[FieldError]:
  return [
    FieldError(
      field="type"
      if error["type"] in TAG_ERRORS
      else ".".join(str(part) for part in error["loc"][1:]),
      message=error["msg"],
      type=error["type"],
    )
    for error in exc.errors()
  ]
