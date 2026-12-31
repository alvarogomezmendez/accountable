// Writes the frontend's types from the backend's description of its API.
// With --check it changes nothing, and fails if the types in the repo are out of date.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@hey-api/openapi-ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const target = join(root, 'frontend', 'src', 'api-types')
const check = process.argv.includes('--check')
const work = mkdtempSync(join(tmpdir(), 'accountable-types-'))

const read = folder =>
  readdirSync(folder)
    .sort()
    .map(name => `${name}\n${readFileSync(join(folder, name), 'utf8').replaceAll('\r\n', '\n')}`)
    .join('\n')

function upToDate(fresh) {
  try {
    return read(fresh) === read(target)
  } catch {
    return false
  }
}

let code = 0
try {
  const description = join(work, 'openapi.json')
  const { status } = spawnSync(
    'uv',
    ['run', '--no-sync', '--directory', 'backend', 'python', '-m', 'app.manage', 'openapi', description],
    {
      cwd: root,
      stdio: 'inherit',
    },
  )
  if (status !== 0) throw new Error("Couldn't read the backend's description of its API.")
  const output = check ? join(work, 'types') : target
  await createClient({ input: description, output, plugins: ['@hey-api/typescript'], logs: { level: 'silent' } })
  if (check && !upToDate(output)) throw new Error("The frontend's types are out of date. Run: npm run types")
  console.log(check ? "The frontend's types match the backend." : 'Wrote frontend/src/api-types.')
} catch (error) {
  console.error(error.message)
  code = 1
} finally {
  rmSync(work, { recursive: true, force: true })
}
process.exit(code)
