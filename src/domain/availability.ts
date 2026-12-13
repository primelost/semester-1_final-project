import type { Booking } from '../models/types'

export function getRemaining(
  itemId: string,
  capacity: number,
  bookings: readonly Booking[],
): number {
  const used = bookings.reduce(
    (sum, booking) =>
      booking.itemId === itemId && booking.status === 'active' ? sum + booking.quantity : sum,
    0,
  )
  return Math.max(0, capacity - used)
}

export function isQuantityValid(quantity: number, remaining: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 5 && quantity <= remaining
}
