import type { Item } from '../models/types'

export class ItemCardElement extends HTMLElement {
  private _item: Item | null = null
  private _selected = false
  private readonly root = this.attachShadow({ mode: 'open' })

  static get observedAttributes(): string[] {
    return ['data-item-id']
  }

  set item(value: Item) {
    this._item = value
    this.render()
  }

  get item(): Item | null {
    return this._item
  }

  set selected(value: boolean) {
    this._selected = value
    this.render()
  }

  get selected(): boolean {
    return this._selected
  }

  connectedCallback(): void {
    this.root.addEventListener('click', this.handleClick)
  }

  disconnectedCallback(): void {
    this.root.removeEventListener('click', this.handleClick)
  }

  attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null): void {
    if (name === 'data-item-id') this.dataset.itemId = newValue ?? ''
  }

  private readonly handleClick = (event: Event): void => {
    const target = event.target
    if (!(target instanceof Element)) return
    if (!target.closest('[data-action="select"]') || !this._item) return
    this.dispatchEvent(
      // * Задание 5 *
      new CustomEvent<{ id: string }>('defense-select', {
        detail: { id: this._item.id },
        bubbles: true,
        composed: true,
      }),
    )
  }

  private render(): void {
    if (!this._item) {
      this.root.textContent = ''
      return
    }
    const item = this._item
    const categoryLabels = { intro: 'Знакомство', training: 'Тренировка', family: 'Семья' }
    this.root.innerHTML = `
      <style>
        :host {
          display: block;
          min-width: 0;
        }

        article {
          display: flex;
          height: 100%;
          flex-direction: column;
          gap: 12px;
          padding: 16px;
          border: 1px solid #d5dfe5;
          border-radius: 12px;
          background: #fff;
          transition: border-color 0.18s, box-shadow 0.18s;
        }

        :host([selected='true']) article {
          border-color: #245f7f;
          box-shadow: 0 0 0 2px #245f7f;
        }

        .item-card__top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .item-card__category {
          padding: 4px 9px;
          border-radius: 999px;
          background: #e5edf2;
          color: #345f79;
          font-size: 12px;
          font-weight: 700;
        }

        .item-card__remaining {
          color: #586d7c;
          font-size: 13px;
        }

        h3 {
          margin: 0;
          color: #20313f;
          font-size: 19px;
          line-height: 1.25;
        }

        p {
          margin: 0;
          color: #586d7c;
          font-size: 14px;
          line-height: 1.5;
        }

        .item-card__feature {
          margin-top: auto;
          color: #345f79;
          font-size: 13px;
          font-weight: 700;
        }

        button {
          min-height: 44px;
          border: 0;
          border-radius: 7px;
          background: #245f7f;
          color: #fff;
          font: inherit;
          font-weight: 650;
          cursor: pointer;
        }

        button:hover {
          background: #194c68;
        }

        button:focus-visible {
          outline: 3px solid #bc770f;
          outline-offset: 3px;
        }

        @media (prefers-reduced-motion: reduce) {
          article {
            transition: none;
          }
        }
      </style>
      <article>
        <div class="item-card__top">
          <span class="item-card__category">${categoryLabels[item.category]}</span>
          <span class="item-card__remaining">Свободно: ${item.remaining}</span>
        </div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
        <div class="item-card__feature">Уровень сложности: ${escapeHtml(item.feature)}</div>
        <button type="button" data-action="select" aria-pressed="${this._selected}">
          ${this._selected ? 'Выбрано' : 'Подробнее и запись'}
        </button>
      </article>
    `
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

if (!customElements.get('item-card')) {
  customElements.define('item-card', ItemCardElement)
}
