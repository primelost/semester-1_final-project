import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const dataDir = process.env.CLIMB_DATA_DIR
  ? path.resolve(process.env.CLIMB_DATA_DIR)
  : path.join(root, 'data')
await fs.mkdir(dataDir, { recursive: true })
await fs.writeFile(path.join(dataDir, 'runtime-bookings.json'), '[]\n', 'utf8')
console.log(`Учебные данные сброшены в ${dataDir}`)
