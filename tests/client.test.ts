import { describe, expect, it, vi } from 'vitest'
import { ApiClient, ApiError } from '../src/api/client'

describe('API-клиент', () => {
  it('не превращает HTTP-ошибку в успешный ответ', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'CAPACITY_EXCEEDED', message: 'Мест недостаточно.' },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    await expect(new ApiClient(fetcher).getItems()).rejects.toBeInstanceOf(ApiError)
  })
  it('различает сетевой отказ', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('offline'))
    await expect(new ApiClient(fetcher).getItems()).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })
  it('разбирает успешный массив предложений', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: 'item-a',
            title: 'Маршрут',
            category: 'intro',
            description: 'Описание содержательного маршрута',
            feature: 'Начальный',
            capacity: 5,
            remaining: 5,
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    await expect(new ApiClient(fetcher).getItems()).resolves.toHaveLength(1)
  })
})
