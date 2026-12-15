import { describe, expect, it } from 'vitest'
import { getRemaining, isQuantityValid } from '../src/domain/availability'
import type { Booking } from '../src/models/types'

const booking = (
  itemId: string,
  quantity: number,
  status: Booking['status'] = 'active',
): Booking => ({
  id: 'x',
  itemId,
  name: 'Участник',
  email: 'test@example.ru',
  quantity,
  comment: '',
  status,
  createdAt: '2026-01-01T00:00:00.000Z',
})

describe('расчёт остатка', () => {
  it('возвращает capacity без заявок', () => {
    expect(getRemaining('item-a', 5, [])).toBe(5)
  })
  it('учитывает активные заявки и не учитывает чужой или отменённый itemId', () => {
    expect(
      getRemaining('item-a', 5, [
        booking('item-a', 2),
        booking('item-b', 3),
        booking('item-a', 2, 'cancelled'),
        booking('item-a', 1),
      ]),
    ).toBe(2)
  })
  it('не мутирует исходный массив', () => {
    const source = [booking('item-a', 2)]
    const copy = [...source]
    getRemaining('item-a', 5, source)
    expect(source).toEqual(copy)
  })
})

describe('допустимость количества', () => {
  it('принимает границы и ровный остаток', () => {
    expect(isQuantityValid(1, 5)).toBe(true)
    expect(isQuantityValid(5, 5)).toBe(true)
  })
  it('отклоняет 0, дробь, больше 5 и остаток', () => {
    expect(isQuantityValid(0, 5)).toBe(false)
    expect(isQuantityValid(2.5, 5)).toBe(false)
    expect(isQuantityValid(6, 10)).toBe(false)
    expect(isQuantityValid(3, 2)).toBe(false)
  })
})
