import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(dateString: string, full = false) {
  const date = new Date(dateString)

  return full
    ? date.toLocaleDateString('en-UK', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        hourCycle: 'h24',
        minute: 'numeric',
        second: 'numeric',
      })
    : date.toLocaleDateString('en-UK', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
}

export function formatRelativeDate(dateString: string, now = new Date()) {
  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }

  const time = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)

  if (date.toDateString() === now.toDateString()) {
    return `Today at ${time}`
  }

  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday at ${time}`
  }

  return `${formatDate(dateString)} at ${time}`
}

type FieldKeys<T> = Extract<keyof T, string>

export type ParseOptions<T extends Record<string, unknown>> = {
  arrays?: FieldKeys<T>[]
  booleans?: FieldKeys<T>[]
  numbers?: FieldKeys<T>[]
}

export function parseFormData<T extends Record<string, unknown>>(formData: FormData, options: ParseOptions<T> = {}): T {
  const data: Record<string, unknown> = {}

  for (const [key, raw] of formData.entries()) {
    const value = parseValue(key, raw, options)

    setDeep(data, key, value, options)
  }

  return data as T
}

function parseValue<T extends Record<string, unknown>>(
  key: string,
  value: FormDataEntryValue,
  options: ParseOptions<T>,
) {
  if (value instanceof File) {
    return value
  }

  if (options.booleans?.includes(key as FieldKeys<T>)) {
    return value === 'true' || value === 'on'
  }

  if (options.numbers?.includes(key as FieldKeys<T>)) {
    return Number(value)
  }

  return value
}

function setDeep<T extends Record<string, unknown>>(
  obj: Record<string, unknown>,
  path: string,
  value: unknown,
  options: ParseOptions<T>,
) {
  const keys = path.split('.')
  let current: Record<string, unknown> = obj

  keys.forEach((key, index) => {
    const isLast = index === keys.length - 1

    if (isLast) {
      const shouldBeArray = options.arrays?.includes(key as FieldKeys<T>)

      if (shouldBeArray) {
        if (!current[key]) {
          current[key] = [value]
        } else {
          current[key] = Array.isArray(current[key]) ? [...(current[key] as unknown[]), value] : [current[key], value]
        }
      } else {
        if (current[key] !== undefined) {
          current[key] = Array.isArray(current[key]) ? [...(current[key] as unknown[]), value] : [current[key], value]
        } else {
          current[key] = value
        }
      }
    } else {
      if (!current[key] || typeof current[key] !== 'object') {
        current[key] = {}
      }

      current = current[key] as Record<string, unknown>
    }
  })
}

export const asRecord = (value: unknown): Record<string, unknown> => {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

export const asText = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

export const fieldLabel = (field: string) =>
  field
    .replace(/^\/data\/(attributes|relationships)\//, '')
    .replace(/~1/g, '/')
    .replace(/~0/g, '~')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/^./, (letter) => letter.toUpperCase())
