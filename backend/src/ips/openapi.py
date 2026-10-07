import copy
import json
from typing import Annotated, Any, Union

import structlog
from fastapi import FastAPI
from fastapi.routing import APIRoute
from pydantic import Field, TypeAdapter
from pydantic.json_schema import JsonSchemaMode

from ips.core.config import BACKEND_ROOT
from ips.realtime.ws.schemas import ClientMessage, server_message_types

SPEC_PATH = BACKEND_ROOT / "openapi.json"
SCHEMA_REF_TEMPLATE = "#/components/schemas/{model}"

log = structlog.get_logger(__name__)


# WebSocket messages belong to no HTTP route, so FastAPI leaves them out of the spec. They are
# added to the exported file, so the generated frontend client gets their types too.
def websocket_schemas() -> tuple[tuple[str, Any, JsonSchemaMode], ...]:
  # Union[...] instead of `|`, because the members are only known at runtime.
  server_message = Annotated[
    Union[tuple(server_message_types())],  # noqa: UP007
    Field(discriminator="type"),
  ]
  return (
    ("ServerMessage", server_message, "serialization"),
    ("ClientMessage", ClientMessage, "validation"),
  )


# The operation id is the endpoint function name
def generate_operation_id(route: APIRoute) -> str:
  return route.name


def build_spec(app: FastAPI) -> dict[str, Any]:
  spec = copy.deepcopy(app.openapi())
  schemas = spec.setdefault("components", {}).setdefault("schemas", {})
  for name, message_type, mode in websocket_schemas():
    schema = TypeAdapter(message_type).json_schema(mode=mode, ref_template=SCHEMA_REF_TEMPLATE)
    # Models shared with REST (FieldError, ErrorCode) keep the definition FastAPI generated.
    for model_name, definition in schema.pop("$defs", {}).items():
      schemas.setdefault(model_name, definition)
    schemas[name] = schema
  return spec


# Writes only when the content changed, so every app start does not touch the file.
def export_openapi(app: FastAPI) -> bool:
  payload = json.dumps(build_spec(app), indent=2, ensure_ascii=False) + "\n"
  if SPEC_PATH.exists() and SPEC_PATH.read_text(encoding="utf-8") == payload:
    log.debug("openapi_unchanged", path=str(SPEC_PATH))
    return False
  SPEC_PATH.write_text(payload, encoding="utf-8")
  log.info("openapi_exported", path=str(SPEC_PATH))
  return True
