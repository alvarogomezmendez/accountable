// Starts Accountable: the backend first, then the frontend, then prints one address.
// The end-to-end tests start the app with this same script. These variables change the defaults:
//   ACCOUNTABLE_PORT       the address to open (5173)
//   ACCOUNTABLE_API_PORT   the backend (8000)
//   ACCOUNTABLE_DB         the database file (data/accountable.db)
//   ACCOUNTABLE_CACHE      where Vite keeps its cache
import { spawn, spawnSync } from 'node:child_process'
import { connect } from 'node:net'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const appPort = Number(process.env.ACCOUNTABLE_PORT ?? 5173)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000)

let backend
let frontend
let stopping = false

function answers(host, port) {
  return new Promise(resolve => {
    const socket = connect({ host, port })
    const finish = result => {
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(1000, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

async function checkPort(port, variable) {
  const taken = await Promise.all(['127.0.0.1', '::1'].map(host => answers(host, port)))
  if (!taken.includes(true)) return
  throw new Error(
    `Port ${port} is already in use, so Accountable can't start.\n` +
      `It may already be running in another window. Otherwise, close the program that uses port ${port}, ` +
      `or set ${variable} to another port, then try again.`,
  )
}

function startBackend() {
  backend = spawn(
    'uv',
    [
      'run',
      '--no-sync',
      'uvicorn',
      'app.main:app',
      '--app-dir',
      'backend',
      '--host',
      '127.0.0.1',
      '--port',
      String(apiPort),
      '--log-level',
      'warning',
    ],
    { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] },
  )
  backend.once('error', error => {
    if (!stopping) fail(error.code === 'ENOENT' ? "uv isn't installed. See docs/STATUS.md for setup." : error.message)
  })
  backend.once('exit', () => {
    if (!stopping) fail('The backend stopped, so Accountable is closing. Any message above says why.')
  })
}

async function waitForBackend() {
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline && !stopping) {
    try {
      const response = await fetch(`http://127.0.0.1:${apiPort}/api/health`)
      if (response.ok) return
    } catch {
      // It isn't listening yet.
    }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  if (!stopping) throw new Error("The backend didn't start within a minute.")
}

async function stopBackend() {
  if (!backend?.pid || backend.exitCode !== null || backend.signalCode !== null) return
  const gone = new Promise(resolve => backend.once('exit', resolve))
  if (process.platform === 'win32') {
    // Windows has no polite signal, and uv's own child has to go too.
    spawnSync('taskkill', ['/pid', String(backend.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    backend.kill('SIGTERM')
  }
  const force = setTimeout(() => backend.kill('SIGKILL'), 5000)
  await gone
  clearTimeout(force)
}

async function stop(code = 0) {
  if (stopping) return
  stopping = true
  await Promise.allSettled([frontend?.close(), stopBackend()])
  process.exit(code)
}

function fail(message) {
  console.error(`\n${message}\n`)
  stop(1)
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop())
// The tests start this script with a channel, and stop it by closing the channel.
if (process.channel) process.on('disconnect', () => stop())

try {
  await checkPort(appPort, 'ACCOUNTABLE_PORT')
  await checkPort(apiPort, 'ACCOUNTABLE_API_PORT')
  startBackend()
  await waitForBackend()
  if (!stopping) {
    frontend = await createServer({
      root: fileURLToPath(new URL('../frontend', import.meta.url)),
      server: { port: appPort },
      logLevel: 'warn',
    })
    await frontend.listen()
    console.log(`\nAccountable is running at http://localhost:${appPort}\nPress Ctrl+C to stop it.\n`)
    process.send?.('ready')
  }
} catch (error) {
  if (!stopping) fail(error.message)
}
