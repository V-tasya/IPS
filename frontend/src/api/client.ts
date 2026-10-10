import axios, { type AxiosError, type AxiosRequestConfig } from 'axios'

export const apiUrl = import.meta.env.VITE_API_URL
if (!apiUrl) {
  throw new Error('Missing VITE_API_URL. Copy .env.example to .env')
}

export const apiClient = axios.create({
  baseURL: apiUrl,
  headers: {
    'Content-Type': 'application/json'
  }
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
