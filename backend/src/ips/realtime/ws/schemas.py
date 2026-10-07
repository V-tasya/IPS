from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from ips.core.discovery import import_domain_modules
from ips.errors.exceptions import ErrorCode
from ips.errors.schemas import FieldError

# Plain comments instead of docstrings in this file: the message schemas are added to
# openapi.json (see ips.openapi), and docstrings would end up in the generated frontend client.

MAX_TOPICS = 50

# Matched exactly, no wildcards. For example "tag:5" or "anchors".
Topic = Annotated[
  str, StringConstraints(pattern=r"^[a-z][a-z0-9_]*(:[A-Za-z0-9_-]+)?$", max_length=64)
]
Topics = Annotated[list[Topic], Field(min_length=1, max_length=MAX_TOPICS)]

# Picked by the client for a message it sends. The reply to that message (including an error)
# carries it back as `request_id`, so the client knows which message the reply is about.
RequestId = Annotated[str, StringConstraints(min_length=1, max_length=64)]


class ClientMessageBase(BaseModel):
  id: RequestId | None = None


class SubscribeMessage(ClientMessageBase):
  type: Literal["subscribe"]
  topics: Topics


class UnsubscribeMessage(ClientMessageBase):
  type: Literal["unsubscribe"]
  topics: Topics


class PingMessage(ClientMessageBase):
  type: Literal["ping"]


# Every message the client may send. A new one has to be added here, or it is rejected as an
# unknown type. Parsed by `type`.
ClientMessage = Annotated[
  SubscribeMessage | UnsubscribeMessage | PingMessage, Field(discriminator="type")
]


# Fields with defaults are always sent, so the schema marks them required. Without this, `type`
# would be optional in the generated TypeScript types.
class ServerMessageBase(BaseModel):
  model_config = ConfigDict(json_schema_serialization_defaults_required=True)


class ConnectedMessage(ServerMessageBase):
  type: Literal["connected"] = "connected"
  connection_id: str
  version: str


# Sent after every subscribe and unsubscribe, with all topics of the connection.
class SubscriptionsMessage(ServerMessageBase):
  type: Literal["subscriptions"] = "subscriptions"
  request_id: str | None = None
  topics: list[str]


class PongMessage(ServerMessageBase):
  type: Literal["pong"] = "pong"
  request_id: str | None = None


class ErrorMessage(ServerMessageBase):
  type: Literal["error"] = "error"
  request_id: str | None = None
  code: ErrorCode
  message: str
  details: list[FieldError] = Field(default_factory=list)


# Every message the server may send: the ones above and each ServerMessageBase subclass in
# domains/<name>/messages.py, which is imported here the same way Alembic imports models.py.
# Only the OpenAPI export needs the full list: the server sends these messages, never parses them.
def server_message_types() -> list[type[ServerMessageBase]]:
  import_domain_modules("messages")
  found: set[type[ServerMessageBase]] = set()
  pending: list[type[ServerMessageBase]] = [ServerMessageBase]
  while pending:
    for subclass in pending.pop().__subclasses__():
      pending.append(subclass)
      # Intermediate base classes have no `type` and are not messages.
      if "type" in subclass.model_fields:
        found.add(subclass)
  # Sorted, so openapi.json does not depend on the order the filesystem lists domains in.
  return sorted(found, key=lambda message_type: message_type.__name__)
