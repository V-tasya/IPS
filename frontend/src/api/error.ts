import { isAxiosError } from 'axios'
import type { ZodError } from 'zod'

import {
  ErrorCode,
  type ErrorMessage,
  type ErrorResponse,
  type FieldError
} from '@/api/generated/model'

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'canceled'
export type WsErrorKind = 'server' | 'timeout' | 'disconnected'

const REQUEST_ID_HEADER = 'x-request-id'
const ERROR_CODES: readonly unknown[] = Object.values(ErrorCode)

// What every API call rejects with. `body` is the backend's ErrorResponse, or null when the
// response was something else (an HTML page from a proxy) or there was no response at all.
export class ApiError<TBody = ErrorResponse> extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | null
  readonly body: TBody | null
  readonly requestId: string | null

  constructor(
    message: string,
    {
      kind,
      status = null,
      body = null,
      requestId = null
    }: {
      kind: ApiErrorKind
      status?: number | null
      body?: TBody | null
      requestId?: string | null
    }
  ) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.body = body
    this.requestId = requestId
  }

  get code(): ErrorCode | null {
    return isErrorResponse(this.body) ? this.body.code : null
  }

  get details(): FieldError[] {
    return isErrorResponse(this.body) ? (this.body.details ?? []) : []
  }
}

// What a WebSocket request rejects with. `body` is the server's ErrorMessage. `messageId` is the
// id the client gave its message, not a request id from the backend logs.
export class WsError extends Error {
  readonly kind: WsErrorKind
  readonly body: ErrorMessage | null
  readonly messageId: string | null

  constructor(
    message: string,
    { kind, body = null }: { kind: WsErrorKind; body?: ErrorMessage | null }
  ) {
    super(message)
    this.name = 'WsError'
    this.kind = kind
    this.body = body
    this.messageId = body?.request_id ?? null
  }

  get code(): ErrorCode | null {
    return this.body?.code ?? null
  }

  get details(): FieldError[] {
    return this.body?.details ?? []
  }
}

export function isErrorResponse(value: unknown): value is ErrorResponse {
  if (!value || typeof value !== 'object') {
    return false
  }

  const body = value as Record<string, unknown>
  return ERROR_CODES.includes(body.code) && typeof body.message === 'string'
}

function errorKind(error: unknown): ApiErrorKind {
  if (!isAxiosError(error)) {
    return 'network'
  }
  if (error.code === 'ERR_CANCELED') {
    return 'canceled'
  }
  if (error.response) {
    return 'http'
  }
  return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' ? 'timeout' : 'network'
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error
  }

  const kind = errorKind(error)
  const message = error instanceof Error ? error.message : 'Request failed'
  if (!isAxiosError(error) || !error.response) {
    return new ApiError(message, { kind })
  }

  const { status, data, headers } = error.response
  const body = isErrorResponse(data) ? data : null
  const header: unknown = headers[REQUEST_ID_HEADER]
  return new ApiError(body?.message ?? message, {
    kind,
    status,
    body,
    requestId: body?.request_id ?? (typeof header === 'string' ? header : null)
  })
}

// The one place that turns an error into text for the user.
export function errorMessage(error: unknown): string {
  if (error instanceof WsError) {
    return wsErrorMessage(error)
  }
  if (!(error instanceof ApiError)) {
    return error instanceof Error && error.message ? error.message : 'Something went wrong'
  }

  if (error.kind === 'timeout') {
    return 'The server took too long to respond'
  }
  if (error.kind !== 'http') {
    return 'Could not reach the server'
  }
  if (isErrorResponse(error.body)) {
    return error.body.message
  }
  return error.status !== null && error.status >= 500
    ? `The server is not responding correctly (${error.status})`
    : `The request was rejected (${error.status})`
}

function wsErrorMessage(error: WsError) {
  if (error.kind === 'timeout') {
    return 'The server took too long to respond'
  }
  return error.kind === 'disconnected'
    ? 'The connection to the server was lost'
    : (error.body?.message ?? error.message)
}

// Field → its first message, the shape a form shows under each field.
export type FieldErrors = Record<string, string>

export function toFieldErrors(details: readonly FieldError[]): FieldErrors {
  const fields: FieldErrors = {}
  for (const detail of details) {
    fields[detail.field] ??= detail.message
  }
  return fields
}

// The fields the server rejected: a 422 from the API or a validation_error over the WebSocket.
export function fieldErrors(error: unknown): FieldErrors {
  return error instanceof ApiError || error instanceof WsError ? toFieldErrors(error.details) : {}
}

// A failed client-side check against a schema Orval generated, in the shape the backend uses.
export function zodFieldErrors(error: ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
    type: issue.code
  }))
}

// Failures that may pass by themselves. A 4xx answer would be the same on the next try.
export function isRetryable(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false
  }
  if (error.kind === 'network' || error.kind === 'timeout') {
    return true
  }
  return error.kind === 'http' && error.status !== null && error.status >= 500
}
