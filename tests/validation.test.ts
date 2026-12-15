import { describe, expect, it } from 'vitest'
import { parseQuantity, validateBookingInput } from '../src/domain/validation'

describe('внешний ввод', () => {
  it('преобразует строку количества после trim', () => {
    expect(parseQuantity(' 2 ')).toBe(2)
    expect(parseQuantity('')).toBeNull()
  })
  it('отклоняет неверный тип и границы', () => {
    expect(
      validateBookingInput({ itemId: 'item-a', name: ' ', email: 'bad', quantity: 0 }).valid,
    ).toBe(false)
    expect(
      validateBookingInput({ itemId: 'item-a', name: 'Имя', email: 'ok@example.ru', quantity: 6 })
        .valid,
    ).toBe(false)
  })
  it('принимает корректный объект', () => {
    expect(
      validateBookingInput({
        itemId: 'item-a',
        name: ' Алекс ',
        email: ' alex@example.ru ',
        quantity: 2,
        comment: '',
      }).valid,
    ).toBe(true)
  })
})
