import axios, { type AxiosRequestConfig } from 'axios'

import { toApiError, type ApiError } from '@/api/error'
import { env } from '@/env'

const REQUEST_TIMEOUT_MS = 15_000

export const apiClient = axios.create({
  baseURL: env.apiUrl,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json'
  }
})

apiClient.interceptors.request.use((config) => {
  if (config.data instanceof FormData) {
    config.headers.delete('Content-Type')
  }
  return config
})

export const customInstance = <T>(
  config: AxiosRequestConfig,
  options?: AxiosRequestConfig
): Promise<T> => {
  return apiClient({
    ...config,
    ...options
  })
    .then(({ data }) => data)
    .catch((error: unknown) => {
      throw toApiError(error)
    })
}

// Orval types the error of every generated hook with this.
export type ErrorType<TError> = ApiError<TError>
export type BodyType<TBody> = TBody
