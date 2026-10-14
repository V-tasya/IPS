import axios, { type AxiosError, type AxiosRequestConfig } from 'axios'

import { env } from '@/env'

export const apiClient = axios.create({
  baseURL: env.apiUrl,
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
  }).then(({ data }) => data)
}

export type ErrorType<TError> = AxiosError<TError>
export type BodyType<TBody> = TBody
