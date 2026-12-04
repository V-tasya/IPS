import { toast as sonnerToast } from 'sonner'

type ToastMessage = Parameters<typeof sonnerToast.success>[0]
type ToastOptions = Parameters<typeof sonnerToast.success>[1]

export type { ToastMessage, ToastOptions }

export const toast = {
  message: (message: ToastMessage, options?: ToastOptions) => sonnerToast(message, options),
  success: (message: ToastMessage, options?: ToastOptions) => sonnerToast.success(message, options),
  error: (message: ToastMessage, options?: ToastOptions) => sonnerToast.error(message, options),
  // Plain, while success and error are green and red.
  info: (message: ToastMessage, options?: ToastOptions) =>
    sonnerToast.info(message, { richColors: false, ...options }),
  warning: (message: ToastMessage, options?: ToastOptions) => sonnerToast.warning(message, options),
  loading: (message: ToastMessage, options?: ToastOptions) => sonnerToast.loading(message, options),
  promise: sonnerToast.promise,
  custom: sonnerToast.custom,
  dismiss: sonnerToast.dismiss
}
