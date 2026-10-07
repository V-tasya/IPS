from pydantic import BaseModel, Field

from ips.errors.exceptions import ErrorCode

# Plain comments instead of docstrings in this file: FastAPI copies model docstrings into
# openapi.json, and from there into the generated frontend client.


class FieldError(BaseModel):
  field: str
  message: str
  type: str


class ErrorResponse(BaseModel):
  code: ErrorCode
  message: str
  request_id: str
  details: list[FieldError] = Field(default_factory=list)
