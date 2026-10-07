import logging
from collections.abc import Mapping, Sequence
from http import HTTPStatus
from typing import Any

import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from ips.errors.exceptions import AppError, ErrorCode
from ips.errors.schemas import ErrorResponse, FieldError

log = structlog.get_logger(__name__)

# The only place where an error code meets an HTTP status.
STATUS_BY_CODE: dict[ErrorCode, HTTPStatus] = {
  ErrorCode.BAD_REQUEST: HTTPStatus.BAD_REQUEST,
  ErrorCode.VALIDATION_ERROR: HTTPStatus.UNPROCESSABLE_ENTITY,
  ErrorCode.UNAUTHORIZED: HTTPStatus.UNAUTHORIZED,
  ErrorCode.FORBIDDEN: HTTPStatus.FORBIDDEN,
  ErrorCode.NOT_FOUND: HTTPStatus.NOT_FOUND,
  ErrorCode.METHOD_NOT_ALLOWED: HTTPStatus.METHOD_NOT_ALLOWED,
  ErrorCode.CONFLICT: HTTPStatus.CONFLICT,
  ErrorCode.SERVICE_UNAVAILABLE: HTTPStatus.SERVICE_UNAVAILABLE,
  ErrorCode.INTERNAL_ERROR: HTTPStatus.INTERNAL_SERVER_ERROR,
}
# The reverse direction, for HTTPException raised by Starlette and FastAPI
CODE_BY_STATUS: dict[int, ErrorCode] = {status: code for code, status in STATUS_BY_CODE.items()}

LOCATIONS = frozenset({"body", "query", "path", "header", "cookie"})


def error_response(
  status_code: int,
  code: ErrorCode,
  message: str,
  request_id: str,
  details: list[FieldError] | None = None,
  headers: Mapping[str, str] | None = None,
) -> JSONResponse:
  body = ErrorResponse(code=code, message=message, request_id=request_id, details=details or [])
  return JSONResponse(
    status_code=status_code, content=body.model_dump(mode="json"), headers=headers
  )


# Pydantic reports "body.name". Drop the location prefix, so the client gets "name".
def field_path(loc: Sequence[str | int]) -> str:
  parts = loc[1:] if loc and loc[0] in LOCATIONS else loc
  return ".".join(str(part) for part in parts) or ".".join(str(part) for part in loc)


def field_errors(errors: Sequence[Any]) -> list[FieldError]:
  return [
    FieldError(field=field_path(error["loc"]), message=error["msg"], type=error["type"])
    for error in errors
  ]


def code_for_status(status_code: int) -> ErrorCode:
  if status_code in CODE_BY_STATUS:
    return CODE_BY_STATUS[status_code]
  return ErrorCode.INTERNAL_ERROR if status_code >= 500 else ErrorCode.BAD_REQUEST


# Services raise this (NotFoundError and the other AppError subclasses). It carries a code, not an
# HTTP status, so the same exception works outside HTTP.
# 4xx are expected client mistakes, so DEBUG. 5xx are ERROR but without a traceback: the cause
# is known (for example the database is down), and `context` says what happened.
async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
  status = STATUS_BY_CODE[exc.code]
  level = logging.ERROR if status >= 500 else logging.DEBUG
  log.log(level, "app_error", code=exc.code, detail=exc.message, context=exc.context)
  return error_response(status, exc.code, exc.message, request.state.request_id)


# The router raises this before any endpoint runs: unknown path (404), wrong method (405).
# It only has a status, so the code comes from CODE_BY_STATUS.
async def handle_http_exception(request: Request, exc: HTTPException) -> JSONResponse:
  message = exc.detail if isinstance(exc.detail, str) else "Request failed"
  return error_response(
    exc.status_code,
    code_for_status(exc.status_code),
    message,
    request.state.request_id,
    headers=exc.headers,
  )


# FastAPI raises this when the body, query or path fails validation, before the endpoint runs.
# Without this handler the client would get FastAPI's own error shape instead of ErrorResponse.
async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
  details = field_errors(exc.errors())
  log.debug("validation_error", fields=[detail.field for detail in details])
  return error_response(
    HTTPStatus.UNPROCESSABLE_ENTITY,
    ErrorCode.VALIDATION_ERROR,
    "Request validation failed",
    request.state.request_id,
    details=details,
  )


# Three handlers, because these exceptions do not inherit from each other. A bare Exception is
# caught by RequestContextMiddleware instead: Starlette would run such a handler outside CORS.
# The decorator form, because add_exception_handler is typed for handlers taking any Exception.
def register_exception_handlers(app: FastAPI) -> None:
  app.exception_handler(AppError)(handle_app_error)
  app.exception_handler(HTTPException)(handle_http_exception)
  app.exception_handler(RequestValidationError)(handle_validation_error)
