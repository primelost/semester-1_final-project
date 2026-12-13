import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const node = process.execPath
const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')

const server = spawn(node, [path.join(root, 'server', 'server.js')], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, PORT: '3001' },
})
const client = spawn(node, [vite, '--host', '127.0.0.1', '--port', '5173'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env },
})

for (const child of [server, client]) {
  child.on('exit', () => {
    server.kill()
    client.kill()
  })
}
