import { ApiClient, ApiError } from '../api/client'
import { ItemCardElement } from '../components/item-card'
import { isQuantityValid } from '../domain/availability'
import { parseQuantity, validateBookingInput } from '../domain/validation'
import { getBookingStatusLabel, type Booking, type Item } from '../models/types'
import { clearDraft, loadDraft, saveDraft, type Draft } from '../storage/draft'
import { loadFilters, saveFilters, type FilterState } from '../storage/filters'

function element<T extends Element>(id: string): T {
  const found = document.getElementById(id)
  if (!found) throw new Error(`Не найден элемент ${id}`)
  return found as unknown as T
}

export class AppController {
  private readonly api = new ApiClient()
  private items: Item[] = []
  private bookings: Booking[] = []
  private selectedId = ''
  private submitting = false
  private hasLoaded = false
  private filters: FilterState = { search: '', category: 'all' }

  private readonly grid = element<HTMLElement>('item-grid')
  private readonly count = element<HTMLElement>('catalog-count')
  private readonly status = element<HTMLElement>('catalog-status')
  private readonly details = element<HTMLElement>('details')
  private readonly form = element<HTMLFormElement>('booking-form')
  private readonly formMessage = element<HTMLElement>('form-message')

  start(): void {
    this.restoreSession()
    this.restoreDraft()
    // * Задание 3 *
    this.updateCommentCount()
    this.bindEvents()
    void this.refresh()
  }

  private restoreSession(): void {
    try {
      const saved = loadFilters(window.sessionStorage)
      if (saved) this.filters = saved
    } catch {
      this.status.textContent =
        'Сохранённые фильтры повреждены. Поиск работает, но данные вкладки не использованы.'
    }
    element<HTMLInputElement>('search').value = this.filters.search
    element<HTMLSelectElement>('category').value = this.filters.category
  }

  private restoreDraft(): void {
    try {
      const draft = loadDraft(window.localStorage)
      if (!draft) return
      element<HTMLInputElement>('item-id').value = draft.itemId
      element<HTMLInputElement>('name').value = draft.name
      element<HTMLInputElement>('email').value = draft.email
      element<HTMLInputElement>('quantity').value = draft.quantity
      element<HTMLTextAreaElement>('comment').value = draft.comment
      this.selectedId = draft.itemId
      this.formMessage.textContent = 'Черновик восстановлен. Остаток проверит сервер.'
    } catch (error) {
      this.formMessage.classList.add('form-message--error')
      this.formMessage.textContent =
        error instanceof Error
          ? `Сохранение недоступно: ${error.message}`
          : 'Сохранённый черновик повреждён.'
    }
  }

  private bindEvents(): void {
    const search = element<HTMLInputElement>('search')
    const category = element<HTMLSelectElement>('category')

    search.addEventListener('input', () => {
      this.filters.search = search.value
      this.saveFilters()
      this.renderCatalog()
    })
    category.addEventListener('change', () => {
      this.filters.category = category.value as FilterState['category']
      this.saveFilters()
      this.renderCatalog()
    })
    element<HTMLButtonElement>('reset-filters').addEventListener('click', () => {
      this.filters = { search: '', category: 'all' }
      search.value = ''
      category.value = 'all'
      this.saveFilters()
      this.renderCatalog()
    })
    element<HTMLButtonElement>('refresh-data').addEventListener('click', () => void this.refresh())

    // * Задание 5 *
    this.grid.addEventListener('defense-select', (event) => {
      if (!(event instanceof CustomEvent)) return
      const id = (event.detail as { id?: unknown }).id
      if (typeof id !== 'string') return
      this.selectItem(id)
    })

    this.form.addEventListener('submit', (event) => {
      event.preventDefault()
      void this.submitBooking()
    })
    this.form.addEventListener('input', () => {
      // * Задание 3 *
      this.updateCommentCount()
      this.saveDraft()
    })
    element<HTMLButtonElement>('clear-form').addEventListener('click', () => this.clearForm())

    element<HTMLElement>('booking-list').addEventListener('click', (event) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const button = target.closest<HTMLButtonElement>('button[data-cancel-id]')
      if (!button) return
      void this.cancelBooking(button.dataset.cancelId ?? '')
    })
  }

  private saveFilters(): void {
    try {
      saveFilters(window.sessionStorage, this.filters)
    } catch {
      this.status.textContent =
        'Фильтры работают сейчас, но вкладка не смогла сохранить их в sessionStorage.'
    }
  }

  private saveDraft(): void {
    const draft: Draft = {
      itemId: element<HTMLInputElement>('item-id').value,
      name: element<HTMLInputElement>('name').value,
      email: element<HTMLInputElement>('email').value,
      quantity: element<HTMLInputElement>('quantity').value,
      comment: element<HTMLTextAreaElement>('comment').value,
    }
    try {
      saveDraft(window.localStorage, draft)
    } catch {
      this.formMessage.classList.add('form-message--error')
      this.formMessage.textContent =
        'Не удалось сохранить черновик в localStorage. Ввод останется на этой странице.'
    }
  }

  private clearForm(): void {
    this.selectedId = ''
    this.form.reset()
    element<HTMLInputElement>('quantity').value = '1'
    element<HTMLInputElement>('item-id').value = ''
    this.updateCommentCount()
    this.clearErrors()
    try {
      clearDraft(window.localStorage)
      this.formMessage.classList.remove('form-message--error')
      this.formMessage.textContent = 'Форма очищена. Серверные заявки сохранены.'
    } catch {
      this.formMessage.classList.add('form-message--error')
      this.formMessage.textContent = 'Поля очищены, но удалить черновик из localStorage не удалось.'
    }
    this.renderCatalog()
    this.renderDetails()
  }

  private async refresh(): Promise<void> {
    this.status.textContent = 'Обновление каталога...'
    try {
      const [items, bookings] = await Promise.all([this.api.getItems(), this.api.getBookings()])
      this.items = items
      this.bookings = bookings
      this.hasLoaded = true
      this.status.textContent = ''
      this.renderCatalog()
      this.renderDetails()
      this.renderBookings()
    } catch (error) {
      // * Задание 8 *
      const reason = this.errorMessage(error).replace(/[.!?]+$/, '')
      const message = `Не удалось загрузить каталог: ${reason}. Повторите попытку.`
      this.status.textContent = this.items.length
        ? `${message} Известные данные сохранены до подключения к серверу.`
        : message
      if (this.items.length) this.renderCatalog()
      this.renderBookings()
    }
  }

  private renderCatalog(): void {
    // * Задание 2 *
    const search = this.filters.search.trim().toLocaleLowerCase()
    const filtered = this.items.filter(
      (item) =>
        (this.filters.category === 'all' || item.category === this.filters.category) &&
        (item.title.toLocaleLowerCase().includes(search) ||
          item.description.toLocaleLowerCase().includes(search)),
    )
    this.count.textContent = `Найдено маршрутов: ${filtered.length}`
    this.updateStats()
    this.grid.replaceChildren()
    if (filtered.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'empty'
      const title = document.createElement('strong')
      title.textContent = 'Маршруты не найдены'
      const hint = document.createElement('p')
      hint.textContent = 'Измените поисковый запрос или сбросьте фильтры.'
      const reset = document.createElement('button')
      reset.type = 'button'
      reset.className = 'button button--secondary'
      reset.textContent = 'Сбросить фильтры'
      reset.addEventListener('click', () => element<HTMLButtonElement>('reset-filters').click())
      empty.append(title, hint, reset)
      this.grid.append(empty)
      return
    }
    for (const item of filtered) {
      const card = new ItemCardElement()
      card.item = item
      card.selected = item.id === this.selectedId
      if (item.id === this.selectedId) card.setAttribute('selected', 'true')
      else card.removeAttribute('selected')
      this.grid.append(card)
    }
  }

  private selectItem(id: string): void {
    const item = this.items.find((entry) => entry.id === id)
    if (!item) return
    this.selectedId = id
    element<HTMLInputElement>('item-id').value = id
    this.saveDraft()
    this.renderCatalog()
    this.renderDetails()
  }

  private renderDetails(): void {
    const item = this.items.find((entry) => entry.id === this.selectedId)
    if (!item) {
      this.details.textContent = this.selectedId
        ? 'Выбранный маршрут больше недоступен. Сохраните остальные поля или выберите другой маршрут.'
        : 'Выберите карточку маршрута.'
      return
    }
    this.details.replaceChildren()
    const title = document.createElement('strong')
    title.textContent = item.title
    const rest = document.createElement('span')
    rest.textContent = `Свободно мест: ${item.remaining} · Уровень: ${item.feature}`
    this.details.append(title, rest)
  }

  private renderBookings(): void {
    this.updateStats()
    const list = element<HTMLElement>('booking-list')
    list.replaceChildren()
    if (this.bookings.length === 0) {
      const empty = document.createElement('p')
      empty.className = 'status'
      empty.textContent = 'Заявок пока нет.'
      list.append(empty)
      return
    }
    for (const booking of this.bookings) {
      const item = this.items.find((entry) => entry.id === booking.itemId)
      const card = document.createElement('article')
      card.className = 'booking-card'
      const content = document.createElement('div')
      const title = document.createElement('h3')
      title.textContent = item?.title ?? booking.itemId
      const quantity = document.createElement('p')
      quantity.textContent = `Мест: ${booking.quantity} · Участник: ${booking.name}`
      const comment = document.createElement('p')
      comment.textContent = `Комментарий: ${booking.comment || 'нет'}`
      const date = document.createElement('p')
      date.textContent = new Date(booking.createdAt).toLocaleString('ru-RU')
      content.append(title, quantity, comment, date)

      const meta = document.createElement('div')
      meta.className = 'booking-card__meta'
      const badge = document.createElement('span')
      badge.className = `badge${booking.status === 'cancelled' ? ' badge--cancelled' : ''}`
      // * Задание 6 *
      badge.textContent = getBookingStatusLabel(booking.status)
      meta.append(badge)
      if (booking.status === 'active') {
        const cancel = document.createElement('button')
        cancel.type = 'button'
        cancel.className = 'button button--secondary'
        cancel.dataset.cancelId = booking.id
        cancel.textContent = 'Отменить'
        meta.append(cancel)
      }

      card.append(content, meta)
      list.append(card)
    }
  }

  private updateStats(): void {
    if (!this.hasLoaded) return
    element<HTMLElement>('stat-items').textContent = String(this.items.length)
    element<HTMLElement>('stat-free').textContent = String(
      this.items.reduce((total, item) => total + item.remaining, 0),
    )
    element<HTMLElement>('stat-bookings').textContent = String(
      this.bookings.filter((booking) => booking.status === 'active').length,
    )
  }

  private clearErrors(): void {
    for (const name of ['name', 'email', 'quantity', 'comment']) {
      element<HTMLElement>(`${name}-error`).textContent = ''
    }
  }

  private updateCommentCount(): void {
    const comment = element<HTMLTextAreaElement>('comment').value
    element<HTMLOutputElement>('comment-count').textContent =
      `Комментарий: ${comment.length} / 200`
  }

  private async submitBooking(): Promise<void> {
    if (this.submitting) return
    this.clearErrors()
    this.formMessage.classList.remove('form-message--error')
    this.formMessage.textContent = ''

    const formData = new FormData(this.form)
    const quantityText = formData.get('quantity')
    const rawQuantity = typeof quantityText === 'string' ? parseQuantity(quantityText) : null
    const result = validateBookingInput({
      itemId: formData.get('itemId'),
      name: formData.get('name'),
      email: formData.get('email'),
      quantity: rawQuantity,
      comment: formData.get('comment'),
    })
    if (!result.valid) {
      for (const [field, message] of Object.entries(result.errors)) {
        const target = document.getElementById(`${field}-error`)
        if (target) target.textContent = message
      }
      this.formMessage.classList.add('form-message--error')
      this.formMessage.textContent = 'Исправьте отмеченные поля.'
      return
    }

    const item = this.items.find((entry) => entry.id === result.data.itemId)
    if (!item) {
      this.formMessage.classList.add('form-message--error')
      this.formMessage.textContent =
        'Выбранный маршрут исчез из каталога. Выберите другой маршрут; остальные поля сохранены.'
      return
    }
    if (!isQuantityValid(result.data.quantity, item.remaining)) {
      element<HTMLElement>('quantity-error').textContent =
        `Свободно мест: ${item.remaining}. Укажите допустимое количество.`
      return
    }

    this.submitting = true
    const submit = element<HTMLButtonElement>('submit-booking')
    submit.disabled = true
    submit.textContent = 'Отправка...'
    try {
      const created = await this.api.createBooking(result.data)
      this.bookings = [created, ...this.bookings.filter((booking) => booking.id !== created.id)]
      element<HTMLInputElement>('name').value = ''
      element<HTMLInputElement>('email').value = ''
      element<HTMLTextAreaElement>('comment').value = ''
      element<HTMLInputElement>('quantity').value = '1'
      this.updateCommentCount()
      try {
        clearDraft(window.localStorage)
      } catch {
        /* ввод уже очищен, а хранилище недоступно */
      }
      this.clearErrors()
      this.formMessage.textContent = 'Заявка сохранена.'
      try {
        await this.refresh()
      } catch {
        this.formMessage.textContent =
          'Заявка сохранена, но обновить каталог не удалось. Нажмите «Обновить данные».'
      }
    } catch (error) {
      this.formMessage.classList.add('form-message--error')
      this.formMessage.textContent = this.errorMessage(error)
      this.saveDraft()
    } finally {
      this.submitting = false
      submit.disabled = false
      submit.textContent = 'Забронировать'
    }
  }

  private async cancelBooking(id: string): Promise<void> {
    if (!id) return
    try {
      const cancelled = await this.api.cancelBooking(id)
      this.bookings = this.bookings.map((booking) => (booking.id === id ? cancelled : booking))
      await this.refresh()
    } catch (error) {
      element<HTMLElement>('bookings-status').textContent = this.errorMessage(error)
    }
  }

  private errorMessage(error: unknown): string {
    if (error instanceof ApiError) return error.message
    return 'Произошла ошибка запроса.'
  }
}
