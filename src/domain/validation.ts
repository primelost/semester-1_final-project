import { isRecord, type BookingInput } from '../models/types'

export type FieldErrors = Partial<
  Record<'itemId' | 'name' | 'email' | 'quantity' | 'comment', string>
>

export function parseQuantity(value: unknown): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) ? parsed : null
}

export function validateEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 120
}

export function validateBookingInput(
  value: unknown,
): { valid: true; data: BookingInput } | { valid: false; errors: FieldErrors } {
  if (!isRecord(value))
    return { valid: false, errors: { itemId: 'Заполните все обязательные поля.' } }
  const errors: FieldErrors = {}
  const itemId = typeof value.itemId === 'string' ? value.itemId.trim() : ''
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  const email = typeof value.email === 'string' ? value.email.trim() : ''
  const comment = typeof value.comment === 'string' ? value.comment : ''
  const quantity = typeof value.quantity === 'number' ? value.quantity : null

  if (!itemId) errors.itemId = 'Выберите маршрут.'
  if (name.length < 2 || name.length > 60) errors.name = 'Введите имя от 2 до 60 символов.'
  if (!validateEmail(email)) errors.email = 'Введите корректный email, например name@example.ru.'
  if (quantity === null || !Number.isInteger(quantity) || quantity < 1 || quantity > 5) {
    errors.quantity = 'Укажите целое число от 1 до 5.'
  }
  if (comment.length > 200) errors.comment = 'Комментарий не должен быть длиннее 200 символов.'

  if (Object.keys(errors).length > 0) return { valid: false, errors }
  return { valid: true, data: { itemId, name, email, quantity: quantity as number, comment } }
}
