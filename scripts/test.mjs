// Runs every test: the quick checks side by side, then the end-to-end tests.
// Everything runs even if something fails, and the command fails if anything did.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const frontend = join(root, 'frontend')

// Finds a package's command file, so it runs the same way on Mac, Linux and Windows.
function bin(from, name, command = name) {
  const manifest = createRequire(join(from, 'package.json')).resolve(`${name}/package.json`)
  const { bin: files } = createRequire(import.meta.url)(manifest)
  return join(dirname(manifest), typeof files === 'string' ? files : files[command])
}

const results = []

function run(title, command, args, { cwd = root, live = false } = {}) {
  return new Promise(resolve => {
    let output = ''
    const child = spawn(command, args, { cwd, stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'] })
    child.stdout?.on('data', data => (output += data))
    child.stderr?.on('data', data => (output += data))
    let finished = false
    const finish = (passed, note = '') => {
      if (finished) return
      finished = true
      if (!live) console.log(`\n=== ${title} ===\n${output}${note}`)
      results.push({ title, passed })
      resolve()
    }
    child.once('error', error => finish(false, `${error.message}\n`))
    child.once('close', code => finish(code === 0))
  })
}

const node = process.execPath
await Promise.all([
  run('Backend unit tests', 'uv', ['run', '--no-sync', 'pytest', '-q']),
  run('Frontend unit tests', node, [bin(frontend, 'vitest'), 'run'], { cwd: frontend }),
  run('Frontend type check', node, [bin(frontend, 'typescript', 'tsc'), '--noEmit'], { cwd: frontend }),
  run('Generated types', node, [join(root, 'scripts', 'types.mjs'), '--check']),
])

console.log('\n=== End-to-end tests ===')
await run('End-to-end tests', node, [bin(root, '@playwright/test', 'playwright'), 'test'], { live: true })

console.log('\n=== Summary ===')
for (const { title, passed } of results) console.log(`${passed ? 'Passed' : 'FAILED'}  ${title}`)
process.exit(results.every(result => result.passed) ? 0 : 1)
