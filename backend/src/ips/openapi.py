import json

import structlog
from fastapi import FastAPI
from fastapi.routing import APIRoute

from ips.core.config import BACKEND_ROOT

SPEC_PATH = BACKEND_ROOT / "openapi.json"

log = structlog.get_logger(__name__)


# The operation id is the endpoint function name
def generate_operation_id(route: APIRoute) -> str:
  return route.name


# Writes only when the content changed, so every app start does not touch the file.
def export_openapi(app: FastAPI) -> bool:
  payload = json.dumps(app.openapi(), indent=2, ensure_ascii=False) + "\n"
  if SPEC_PATH.exists() and SPEC_PATH.read_text(encoding="utf-8") == payload:
    log.debug("openapi_unchanged", path=str(SPEC_PATH))
    return False
  SPEC_PATH.write_text(payload, encoding="utf-8")
  log.info("openapi_exported", path=str(SPEC_PATH))
  return True
