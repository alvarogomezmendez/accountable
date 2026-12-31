// Claude Code runs this when it finishes a turn. If a check fails, it sends the failure back to be fixed.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Set when this hook has already sent it back once, so it can't loop forever.
const { stop_hook_active: sentBack } = JSON.parse(readFileSync(0, 'utf8'))
if (sentBack) process.exit(0)

const { status, stdout, stderr } = spawnSync('npm run check:quick', { shell: true, encoding: 'utf8' })
if (status === 0) process.exit(0)

// Only the steps that failed, because the whole output is long.
const steps = stdout.split(/^(?==== .+ ===$)/m)
const failed = steps.filter(step => stdout.includes(`\nFAILED  ${step.match(/^=== (.+) ===/)?.[1]}\n`))
const output = failed.length > 0 ? failed.join('\n') : stdout + stderr
console.log(
  JSON.stringify({
    decision: 'block',
    reason: `npm run check:quick failed. Fix the cause without weakening a check. If you can't, say what still fails.\n\n${output.slice(-9000)}`,
  }),
)
