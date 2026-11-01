import type { ZodType } from 'zod'

import { zodFieldErrors } from '@/api/error'
import { ErrorCode, type FieldError } from '@/api/generated/model'
import { apiError } from '@/mocks/http/responses'

type Schemas<Params, Query, Body> = {
  params?: { schema: ZodType<Params>; value: unknown }
  query?: { schema: ZodType<Query>; url: URL }
  body?: { schema: ZodType<Body>; request: Request; multipart?: boolean }
}

type Validated<Params, Query, Body> =
  | { ok: true; params: Params; query: Query; body: Body }
  | { ok: false; response: Response }

// A query string only has strings. Numbers are turned back into numbers, as FastAPI does.
function queryObject(url: URL) {
  const query: Record<string, unknown> = {}
  for (const [key, value] of url.searchParams) {
    query[key] = /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value
  }
  return query
}

async function readBody(request: Request, multipart: boolean) {
  if (multipart) {
    const form = await request.formData().catch(() => null)
    return form ? Object.fromEntries(form) : {}
  }

  const text = await request.text()
  return text === '' ? undefined : (JSON.parse(text) as unknown)
}

function check<T>(schema: ZodType<T> | undefined, value: unknown, details: FieldError[]) {
  if (!schema) {
    return undefined as T
  }

  const result = schema.safeParse(value)
  if (!result.success) {
    details.push(...zodFieldErrors(result.error))
    return undefined as T
  }
  return result.data
}

export function validationFailed(details: FieldError[]) {
  return apiError(422, ErrorCode.validation_error, 'Request validation failed', details)
}

function invalid(details: FieldError[]): { ok: false; response: Response } {
  return { ok: false, response: validationFailed(details) }
}

// Checks the path, query and body against the Zod schemas Orval generates, all at once, like
// FastAPI. A failure is the backend's 422 with every field that is wrong.
export async function validate<Params = undefined, Query = undefined, Body = undefined>({
  params,
  query,
  body
}: Schemas<Params, Query, Body>): Promise<Validated<Params, Query, Body>> {
  const details: FieldError[] = []

  // FastAPI stops at a body that is not JSON and reports where the parser failed.
  let bodyValue: unknown
  if (body) {
    try {
      bodyValue = await readBody(body.request, body.multipart ?? false)
    } catch (error) {
      const position = /position (\d+)/.exec(String(error))?.[1] ?? '0'
      return invalid([{ field: position, message: 'JSON decode error', type: 'json_invalid' }])
    }
  }

  const checkedParams = check(params?.schema, params?.value, details)
  const checkedQuery = check(query?.schema, query ? queryObject(query.url) : undefined, details)
  const checkedBody = check(body?.schema, bodyValue, details)

  if (details.length > 0) {
    return invalid(details)
  }

  return { ok: true, params: checkedParams, query: checkedQuery, body: checkedBody }
}
