import { isRecord } from '../models/types'

export interface Draft {
  itemId: string
  name: string
  email: string
  quantity: string
  comment: string
}

// * Задание 4 *
export const DRAFT_KEY = 'climb-draft-v1:defense'

export function loadDraft(storage: Storage): Draft | null {
  const raw = storage.getItem(DRAFT_KEY)
  if (!raw) return null
  const value: unknown = JSON.parse(raw)
  if (!isRecord(value)) throw new Error('Некорректный формат сохранённого черновика.')
  const allowed = ['itemId', 'name', 'email', 'quantity', 'comment']
  if (Object.keys(value).some((key) => !allowed.includes(key)))
    throw new Error('Некорректный черновик.')
  if (!Object.values(value).every((part) => typeof part === 'string'))
    throw new Error('Некорректный черновик.')
  return value as unknown as Draft
}

export function saveDraft(storage: Storage, draft: Draft): void {
  storage.setItem(DRAFT_KEY, JSON.stringify(draft))
}

export function clearDraft(storage: Storage): void {
  storage.removeItem(DRAFT_KEY)
}
