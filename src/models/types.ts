export const CATEGORY_IDS = ['intro', 'training', 'family'] as const
export type CategoryId = (typeof CATEGORY_IDS)[number]

export type BookingStatus = 'active' | 'cancelled'

// * Задание 6 *
export function getBookingStatusLabel(status: BookingStatus): string {
  return status === 'active' ? 'Действует' : 'Отменена'
}

export interface Item {
  id: string
  title: string
  category: CategoryId
  description: string
  feature: string
  capacity: number
  remaining: number
}

export interface Booking {
  id: string
  itemId: string
  name: string
  email: string
  quantity: number
  comment: string
  status: BookingStatus
  createdAt: string
}

export interface BookingInput {
  itemId: string
  name: string
  email: string
  quantity: number
  comment?: string
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && (CATEGORY_IDS as readonly string[]).includes(value)
}

export function isItem(value: unknown): value is Item {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.title === 'string' &&
    isCategoryId(value.category) &&
    typeof value.description === 'string' &&
    typeof value.feature === 'string' &&
    typeof value.capacity === 'number' &&
    Number.isInteger(value.capacity) &&
    typeof value.remaining === 'number' &&
    Number.isInteger(value.remaining)
  )
}

export function isBooking(value: unknown): value is Booking {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.itemId === 'string' &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    typeof value.quantity === 'number' &&
    Number.isInteger(value.quantity) &&
    typeof value.comment === 'string' &&
    (value.status === 'active' || value.status === 'cancelled') &&
    typeof value.createdAt === 'string'
  )
}
