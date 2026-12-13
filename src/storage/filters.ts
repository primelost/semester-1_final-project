import { isRecord, isCategoryId, type CategoryId } from '../models/types'

export interface FilterState {
  search: string
  category: CategoryId | 'all'
}

export const FILTER_KEY = 'climb-filters-v1'

export function loadFilters(storage: Storage): FilterState | null {
  const raw = storage.getItem(FILTER_KEY)
  if (!raw) return null
  const value: unknown = JSON.parse(raw)
  if (!isRecord(value) || typeof value.search !== 'string')
    throw new Error('Некорректные сохранённые фильтры.')
  if (value.category !== 'all' && !isCategoryId(value.category))
    throw new Error('Некорректные сохранённые фильтры.')
  return { search: value.search, category: value.category as FilterState['category'] }
}

export function saveFilters(storage: Storage, filters: FilterState): void {
  storage.setItem(FILTER_KEY, JSON.stringify(filters))
}
