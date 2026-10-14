import type { ErrorType } from '@/api/client'
import type { ErrorResponse } from '@/api/generated/model'

export function apiErrorMessage(error: ErrorType<ErrorResponse>) {
  return error.response?.data?.message ?? 'Could not reach the server'
}
