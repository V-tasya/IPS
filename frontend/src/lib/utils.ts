import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Focuses a text input with the caret after its text, without selecting it.
export function focusAtEnd(input: HTMLInputElement | null | undefined) {
  if (!input) {
    return
  }

  input.focus()
  input.setSelectionRange(input.value.length, input.value.length)
}
