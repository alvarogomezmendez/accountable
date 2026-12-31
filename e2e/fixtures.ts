import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'
import { fork, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url))

type Ports = { app: number; api: number }

/** The whole app, started by the same script as `npm run dev`, with its own ports and database. */
export class App {
  readonly folder = mkdtempSync(join(tmpdir(), 'accountable-e2e-'))
  readonly db = join(this.folder, 'accountable.db')
  readonly port: number
  readonly apiPort: number
  readonly env: NodeJS.ProcessEnv
  output = ''
  /** The test file that used it last. */
  file?: string
  private child?: ChildProcess

  constructor(slot: number, firstPorts: Ports) {
    this.port = firstPorts.app + slot
    this.apiPort = firstPorts.api + slot
    this.env = {
      ...process.env,
      ACCOUNTABLE_PORT: String(this.port),
      ACCOUNTABLE_API_PORT: String(this.apiPort),
      ACCOUNTABLE_DB: this.db,
      ACCOUNTABLE_CACHE: join(root, 'node_modules', `.vite-e2e-${slot}`),
    }
  }

  get url() {
    return `http://localhost:${this.port}`
  }

  async start() {
    this.output = ''
    const child = fork(join(root, 'scripts', 'dev.mjs'), { env: this.env, silent: true, execArgv: [] })
    this.child = child
    child.stdout?.on('data', data => (this.output += data))
    child.stderr?.on('data', data => (this.output += data))
    await new Promise<void>((resolve, reject) => {
      child.once('message', () => resolve())
      child.once('exit', () => reject(new Error(`The app didn't start:\n${this.output}`)))
    })
  }

  async stop() {
    const child = this.child
    this.child = undefined
    if (!child || child.exitCode !== null) return
    const gone = new Promise(resolve => child.once('exit', resolve))
    child.disconnect()
    await gone
  }

  async restart() {
    await this.stop()
    await this.start()
  }

  /** Runs `npm run seed` or `npm run clear` on this app's database, and returns what it printed. */
  command(name: 'seed' | 'clear') {
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
    const result = spawnSync(npm, ['run', name], {
      cwd: root,
      env: this.env,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    })
    if (result.status !== 0) throw new Error(result.stdout + result.stderr)
    return result.stdout
  }

  async remove() {
    await this.stop()
    if (existsSync(this.folder)) rmSync(this.folder, { recursive: true, force: true })
  }
}

type Allowed = { errors: RegExp[] }

export const test = base.extend<
  { freshData: void; allowed: Allowed; api: APIRequestContext },
  { firstPorts: Ports; app: App }
>({
  // Each worker adds its own number to these.
  firstPorts: [{ app: 5300, api: 8300 }, { scope: 'worker' }],
  app: [
    async ({ firstPorts }, use, info) => {
      const app = new App(info.parallelIndex, firstPorts)
      await app.start()
      await use(app)
      await app.remove()
    },
    { scope: 'worker', timeout: 60_000 },
  ],
  baseURL: async ({ app }, use) => use(app.url),

  // Each file starts from the sample data, whatever the file before it changed.
  freshData: [
    async ({ app }, use, info) => {
      if (app.file && app.file !== info.file) app.command('seed')
      app.file = info.file
      await use()
    },
    { auto: true },
  ],

  // Every test also fails on a console error, or a request to anywhere but this computer.
  // A test adds the errors it causes on purpose to `allowed`, such as a refused save.
  allowed: [
    async ({ context }, use) => {
      const allowed: Allowed = { errors: [] }
      const problems: string[] = []
      const watch = (page: Page) => {
        page.on('pageerror', error => problems.push(`Error: ${error.message}`))
        page.on('console', message => {
          if (message.type() !== 'error' && message.type() !== 'warning') return
          problems.push(`Console: ${message.text()} (${message.location().url})`)
        })
        page.on('request', request => {
          const { protocol, hostname } = new URL(request.url())
          if (protocol.startsWith('http') && hostname !== 'localhost')
            problems.push(`Outside request: ${request.url()}`)
        })
      }
      context.on('page', watch)
      await use(allowed)
      expect(problems.filter(problem => !allowed.errors.some(pattern => pattern.test(problem)))).toEqual([])
    },
    { auto: true },
  ],

  api: async ({ playwright, app }, use) => {
    const api = await playwright.request.newContext({ baseURL: `http://127.0.0.1:${app.apiPort}` })
    await use(api)
    await api.dispose()
  },
})

export { expect }
