import { isBooking, isItem, type Booking, type BookingInput, type Item } from '../models/types'

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new ApiError('INVALID_JSON', 'Сервер вернул некорректный ответ.', response.status)
  }
}

async function request<T>(
  fetcher: FetchLike,
  path: string,
  init: RequestInit | undefined,
  validate: (value: unknown) => value is T,
): Promise<T> {
  let response: Response
  try {
    response = await fetcher(path, init)
  } catch {
    throw new ApiError(
      'NETWORK_ERROR',
      'Сервер недоступен. Проверьте соединение и попробуйте снова.',
      0,
    )
  }
  const value = await parseJson(response)
  if (!response.ok) {
    if (typeof value === 'object' && value !== null && 'error' in value) {
      const error = (value as { error?: unknown }).error
      if (typeof error === 'object' && error !== null && 'code' in error && 'message' in error) {
        const record = error as { code: unknown; message: unknown }
        if (typeof record.code === 'string' && typeof record.message === 'string') {
          throw new ApiError(record.code, record.message, response.status)
        }
      }
    }
    throw new ApiError(
      'HTTP_ERROR',
      `Запрос отклонён сервером (${response.status}).`,
      response.status,
    )
  }
  if (!validate(value))
    throw new ApiError(
      'INVALID_RESPONSE',
      'Сервер вернул данные в неожиданном формате.',
      response.status,
    )
  return value
}

function isItemArray(value: unknown): value is Item[] {
  return Array.isArray(value) && value.every(isItem)
}

function isBookingArray(value: unknown): value is Booking[] {
  return Array.isArray(value) && value.every(isBooking)
}

export class ApiClient {
  constructor(private readonly fetcher: FetchLike = globalThis.fetch.bind(globalThis)) {}

  getItems(): Promise<Item[]> {
    // * Задание 8 *
    return request(this.fetcher, '/api/items', undefined, isItemArray)
  }

  getItem(id: string): Promise<Item> {
    return request(this.fetcher, `/api/items/${encodeURIComponent(id)}`, undefined, isItem)
  }

  getBookings(): Promise<Booking[]> {
    return request(this.fetcher, '/api/bookings', undefined, isBookingArray)
  }

  createBooking(input: BookingInput): Promise<Booking> {
    return request(
      this.fetcher,
      '/api/bookings',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
      isBooking,
    )
  }

  cancelBooking(id: string): Promise<Booking> {
    return request(
      this.fetcher,
      `/api/bookings/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      },
      isBooking,
    )
  }
}
