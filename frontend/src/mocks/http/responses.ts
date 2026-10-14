import { delay } from 'msw'

import type { ErrorCode, ErrorResponse, FieldError } from '@/api/generated/model'
import { LATENCY_MS } from '@/mocks/scenario'

const REQUEST_ID_HEADER = 'X-Request-ID'

let lastRequestId = 0

// Like the backend, every response carries a request id, and an error repeats it in its body.
function nextRequestId() {
  lastRequestId += 1
  return `mock-${lastRequestId}`
}

export function latency() {
  return delay(LATENCY_MS)
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { [REQUEST_ID_HEADER]: nextRequestId() } })
}

export function file(data: ArrayBuffer, mediaType: string) {
  return new Response(data, {
    headers: {
      'Content-Type': mediaType,
      [REQUEST_ID_HEADER]: nextRequestId(),
      // The map reads the pixels of the image, which needs CORS when the API is on another origin.
      'Access-Control-Allow-Origin': '*'
    }
  })
}

export function created(body: unknown) {
  return json(body, 201)
}

export function noContent() {
  return new Response(null, { status: 204, headers: { [REQUEST_ID_HEADER]: nextRequestId() } })
}

export function apiError(
  status: number,
  code: ErrorCode,
  message: string,
  details: FieldError[] = []
) {
  const requestId = nextRequestId()
  const body: ErrorResponse = { code, message, request_id: requestId, details }
  return Response.json(body, { status, headers: { [REQUEST_ID_HEADER]: requestId } })
}
