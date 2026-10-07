from enum import StrEnum
from typing import ClassVar


# Values sent as ErrorResponse.code.
class ErrorCode(StrEnum):
  BAD_REQUEST = "bad_request"
  VALIDATION_ERROR = "validation_error"
  UNAUTHORIZED = "unauthorized"
  FORBIDDEN = "forbidden"
  NOT_FOUND = "not_found"
  METHOD_NOT_ALLOWED = "method_not_allowed"
  CONFLICT = "conflict"
  SERVICE_UNAVAILABLE = "service_unavailable"
  INTERNAL_ERROR = "internal_error"


class AppError(Exception):
  """Base of expected errors raised by domain code.

  It carries no HTTP status, so services behave the same when called outside HTTP (MQTT).
  `message` is sent to the client. Keyword arguments become `context`, which is only logged:

      raise NotFoundError("Device not found", device_id=device_id)

  Raise one of the subclasses below (or a domain subclass of them). A bare AppError is a 500.
  """

  code: ClassVar[ErrorCode] = ErrorCode.INTERNAL_ERROR

  def __init__(self, message: str, **context: object) -> None:
    super().__init__(message)
    self.message = message
    self.context = context


class InvalidRequestError(AppError):
  code = ErrorCode.BAD_REQUEST


class NotFoundError(AppError):
  code = ErrorCode.NOT_FOUND


class ConflictError(AppError):
  code = ErrorCode.CONFLICT


class ServiceUnavailableError(AppError):
  code = ErrorCode.SERVICE_UNAVAILABLE
