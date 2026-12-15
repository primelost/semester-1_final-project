import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const dataDir = process.env.CLIMB_DATA_DIR
  ? path.resolve(process.env.CLIMB_DATA_DIR)
  : path.join(root, 'data')
const itemsPath = path.join(dataDir, 'items.seed.json')
const bookingsPath = path.join(dataDir, 'runtime-bookings.json')
const distDir = path.join(root, 'dist')
const port = Number(process.env.PORT ?? 3001)

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, 'utf8'))
}

async function writeJson(filePath, value) {
  const temporary = `${filePath}.tmp-${process.pid}`
  await fs.writeFile(temporary, JSON.stringify(value, null, 2), 'utf8')
  await fs.rename(temporary, filePath)
}

async function ensureBookings() {
  try {
    await fs.access(bookingsPath)
  } catch {
    await fs.mkdir(dataDir, { recursive: true })
    await writeJson(bookingsPath, [])
  }
}

await ensureBookings()

const items = await readJson(itemsPath)
let bookings = await readJson(bookingsPath)

function send(res, status, value, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  res.end(JSON.stringify(value))
}

function error(res, status, code, message, extraHeaders = {}) {
  send(res, status, { error: { code, message } }, extraHeaders)
}

function remaining(itemId) {
  const item = items.find((entry) => entry.id === itemId)
  if (!item) return 0
  const used = bookings.reduce(
    (sum, booking) =>
      booking.itemId === itemId && booking.status === 'active' ? sum + booking.quantity : sum,
    0,
  )
  return Math.max(0, item.capacity - used)
}

function publicItem(item) {
  return { ...item, remaining: remaining(item.id) }
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function exactKeys(value, allowed) {
  return isObject(value) && Object.keys(value).every((key) => allowed.includes(key))
}

function emailValid(value) {
  return (
    typeof value === 'string' &&
    value.length <= 120 &&
    !/\s/.test(value) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  )
}

async function readBody(req) {
  let raw = ''
  for await (const chunk of req) raw += chunk
  return raw
}

function contentType(req) {
  const value = req.headers['content-type']
  return typeof value === 'string' && /^application\/json(?:\s*;|$)/i.test(value)
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`)
  let relative =
    url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '')
  const candidate = path.resolve(distDir, relative)
  if (!candidate.startsWith(distDir)) return false
  fs.readFile(candidate)
    .then((body) => {
      const ext = path.extname(candidate).toLowerCase()
      const types = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.svg': 'image/svg+xml',
        '.json': 'application/json',
      }
      res.writeHead(200, {
        'Content-Type': `${types[ext] ?? 'application/octet-stream'}; charset=utf-8`,
      })
      res.end(body)
    })
    .catch(() => {
      fs.readFile(path.join(distDir, 'index.html'))
        .then((body) => {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(body)
        })
        .catch(() =>
          error(
            res,
            404,
            'NOT_FOUND',
            'Страница сборки не найдена. Сначала выполните npm run build.',
          ),
        )
    })
  return true
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
    const pathname = url.pathname

    if (!pathname.startsWith('/api/')) {
      if (req.method === 'GET' && serveStatic(req, res)) return
      return error(res, 404, 'NOT_FOUND', 'Маршрут не найден.')
    }

    if (req.method === 'GET' && pathname === '/api/items')
      return send(res, 200, items.map(publicItem))

    const itemMatch = pathname.match(/^\/api\/items\/([^/]+)$/)
    if (itemMatch) {
      if (req.method !== 'GET')
        return error(res, 405, 'METHOD_NOT_ALLOWED', 'Для предложения поддержан только GET.', {
          Allow: 'GET',
        })
      const item = items.find((entry) => entry.id === decodeURIComponent(itemMatch[1]))
      return item
        ? send(res, 200, publicItem(item))
        : error(res, 404, 'NOT_FOUND', 'Предложение не найдено.')
    }

    if (pathname === '/api/bookings') {
      if (req.method === 'GET') {
        const sorted = [...bookings].sort((a, b) => {
          const time = b.createdAt.localeCompare(a.createdAt)
          return time !== 0 ? time : b.id.localeCompare(a.id)
        })
        return send(res, 200, sorted)
      }
      if (req.method !== 'POST')
        return error(res, 405, 'METHOD_NOT_ALLOWED', 'Для заявок поддержаны GET и POST.', {
          Allow: 'GET, POST',
        })
      if (!contentType(req))
        return error(
          res,
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Отправьте данные в формате application/json.',
        )
      let body
      try {
        body = JSON.parse(await readBody(req))
      } catch {
        return error(res, 400, 'INVALID_JSON', 'Тело запроса содержит некорректный JSON.')
      }
      if (!exactKeys(body, ['itemId', 'name', 'email', 'quantity', 'comment'])) {
        return error(res, 400, 'VALIDATION_ERROR', 'Переданы отсутствующие или неизвестные поля.')
      }
      if (
        typeof body.itemId !== 'string' ||
        typeof body.name !== 'string' ||
        !emailValid(body.email) ||
        typeof body.quantity !== 'number' ||
        !Number.isInteger(body.quantity) ||
        (body.comment !== undefined && typeof body.comment !== 'string')
      ) {
        return error(res, 400, 'VALIDATION_ERROR', 'Проверьте типы и формат полей заявки.')
      }
      const name = body.name.trim()
      const email = body.email.trim()
      if (
        name.length < 2 ||
        name.length > 60 ||
        // * Задание 7 *
        body.quantity < 1 ||
        body.quantity > 3 ||
        email.length > 120
      ) {
        return error(
          res,
          400,
          // * Задание 7 *
          'VALIDATION_ERROR',
          'Имя должно быть от 2 до 60 символов, количество — от 1 до 3.',
        )
      }
      if (body.comment !== undefined && body.comment.length > 200) {
        return error(
          res,
          400,
          'VALIDATION_ERROR',
          'Комментарий не должен быть длиннее 200 символов.',
        )
      }
      if (!items.some((item) => item.id === body.itemId))
        return error(res, 404, 'NOT_FOUND', 'Неизвестное предложение.')
      if (body.quantity > remaining(body.itemId))
        return error(
          res,
          409,
          'CAPACITY_EXCEEDED',
          'Свободных мест недостаточно для такого количества.',
        )

      const now = new Date()
      const createdAt = now.toISOString()
      const random = await import('node:crypto').then((crypto) => crypto.randomUUID())
      const booking = {
        id: random,
        itemId: body.itemId,
        name,
        email,
        quantity: body.quantity,
        comment: body.comment ?? '',
        status: 'active',
        createdAt,
      }
      const next = [booking, ...bookings]
      await writeJson(bookingsPath, next)
      bookings = next
      return send(res, 201, booking)
    }

    const bookingMatch = pathname.match(/^\/api\/bookings\/([^/]+)$/)
    if (bookingMatch) {
      if (req.method !== 'PATCH')
        return error(res, 405, 'METHOD_NOT_ALLOWED', 'Для заявки поддержан только PATCH.', {
          Allow: 'PATCH',
        })
      if (!contentType(req))
        return error(
          res,
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Отправьте данные в формате application/json.',
        )
      let body
      try {
        body = JSON.parse(await readBody(req))
      } catch {
        return error(res, 400, 'INVALID_JSON', 'Тело запроса содержит некорректный JSON.')
      }
      if (!exactKeys(body, ['status']) || body.status !== 'cancelled') {
        return error(
          res,
          400,
          'VALIDATION_ERROR',
          'PATCH принимает только поле status со значением cancelled.',
        )
      }
      const id = decodeURIComponent(bookingMatch[1])
      const booking = bookings.find((entry) => entry.id === id)
      if (!booking) return error(res, 404, 'NOT_FOUND', 'Заявка не найдена.')
      if (booking.status === 'cancelled') return send(res, 200, booking)
      const next = bookings.map((entry) =>
        entry.id === id ? { ...entry, status: 'cancelled' } : entry,
      )
      await writeJson(bookingsPath, next)
      bookings = next
      return send(
        res,
        200,
        bookings.find((entry) => entry.id === id),
      )
    }

    return error(res, 404, 'NOT_FOUND', 'Маршрут не найден.')
  } catch (errorValue) {
    if (errorValue instanceof SyntaxError)
      return error(res, 400, 'INVALID_JSON', 'Тело запроса содержит некорректный JSON.')
    console.error(errorValue)
    return error(res, 500, 'STORAGE_ERROR', 'Не удалось прочитать или сохранить рабочие данные.')
  }
})

server.listen(port, '0.0.0.0', () => {
  console.log(`Скалодром запущен: http://localhost:${port}`)
})
