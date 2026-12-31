// The steps behind npm test, npm run check and npm run format.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const frontend = join(root, 'frontend')
const node = process.execPath

// Finds a package's command file, so it runs the same way on Mac, Linux and Windows.
function bin(from, name, command = name) {
  const manifest = createRequire(join(from, 'package.json')).resolve(`${name}/package.json`)
  const { bin: files } = createRequire(import.meta.url)(manifest)
  return join(dirname(manifest), typeof files === 'string' ? files : files[command])
}

const uv = (title, ...args) => ({ title, command: 'uv', args: ['run', '--no-sync', ...args] })
const FORMATTED = ['frontend', 'e2e', 'scripts', '*.{js,ts}', '.prettierrc.json', 'package.json']
const prettier = option => ({
  title: 'Prettier',
  command: node,
  args: [bin(root, 'prettier'), option, '--log-level', 'warn', ...FORMATTED],
})

export const formatting = [prettier('--write'), uv('Ruff format', 'ruff', 'format')]

export const staticChecks = [
  prettier('--check'),
  { title: 'ESLint', command: node, args: [bin(root, 'eslint'), '--max-warnings', '0', '.'] },
  uv('Ruff format', 'ruff', 'format', '--check'),
  uv('Ruff check', 'ruff', 'check'),
  uv('Backend type check', 'ty', 'check', '--error-on-warning'),
  {
    title: 'Gitleaks',
    command: 'gitleaks',
    args: ['dir', '.', '--no-banner', '--no-color', '--redact', '--verbose'],
    missing: "gitleaks isn't installed. See docs/STATUS.md for setup.",
  },
]

export const unitTests = [
  uv('Backend unit tests', 'pytest', '-q', '--cov'),
  {
    title: 'Frontend unit tests',
    command: node,
    args: [bin(frontend, 'vitest'), 'run', '--coverage'],
    cwd: frontend,
  },
  {
    title: 'Frontend type check',
    command: node,
    args: [bin(frontend, 'typescript', 'tsc'), '--noEmit'],
    cwd: frontend,
  },
  { title: 'Generated types', command: node, args: [join(root, 'scripts', 'types.mjs'), '--check'] },
]

export const endToEndTests = {
  title: 'End-to-end tests',
  command: node,
  args: [bin(root, '@playwright/test', 'playwright'), 'test'],
  live: true,
}

function run({ title, command, args, cwd = root, live = false, missing }) {
  return new Promise(resolve => {
    let output = ''
    if (live) console.log(`\n=== ${title} ===`)
    const child = spawn(command, args, { cwd, stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'] })
    child.stdout?.on('data', data => (output += data))
    child.stderr?.on('data', data => (output += data))
    let finished = false
    const finish = (passed, note = '') => {
      if (finished) return
      finished = true
      if (!live) console.log(`\n=== ${title} ===\n${output}${note}`)
      resolve({ title, passed })
    }
    child.once('error', error => finish(false, `${(error.code === 'ENOENT' && missing) || error.message}\n`))
    child.once('close', code => finish(code === 0))
  })
}

/** Runs each group's steps side by side, one group after another. Every step runs, and it fails if any of them did. */
export async function runAll(...groups) {
  const results = []
  for (const group of groups) results.push(...(await Promise.all(group.map(run))))
  console.log('\n=== Summary ===')
  for (const { title, passed } of results) console.log(`${passed ? 'Passed' : 'FAILED'}  ${title}`)
  process.exit(results.every(result => result.passed) ? 0 : 1)
}
