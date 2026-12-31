// Claude Code runs this before it edits a file or runs a command. It blocks any edit to .env, where the secrets are.
import { readFileSync, realpathSync } from 'node:fs'
import { basename } from 'node:path'

const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8'))

// Lower case, because .ENV is the same file on Mac and Windows.
const isEnv = path => basename(path).toLowerCase() === '.env'

function target(path) {
  try {
    return realpathSync(path)
  } catch {
    // It doesn't exist yet.
    return path
  }
}

const ENV = String.raw`(?<![\w.=/-])["']?(?:[^\s"'=]*/)?\.env(?![\w.-])`
const WRITES = [
  new RegExp(String.raw`>\|?\s*${ENV}`, 'i'),
  new RegExp(String.raw`\bof=["']?(?:[^\s"'=]*/)?\.env(?![\w.-])`, 'i'),
  new RegExp(String.raw`\b(?:tee|cp|mv|rm|ln|touch|truncate|unlink|install|patch|chmod)\s(?:.*\s)?${ENV}`, 'i'),
  new RegExp(String.raw`\b(?:sed|perl|ruby)\s(?:.*\s)?-\w*i.*\s${ENV}`, 'i'),
  new RegExp(String.raw`\b(?:open|write_text|writeFile\w*|appendFile\w*|Path)\(\s*["'](?:[^\s"'=]*/)?\.env["']`, 'i'),
]

// A best effort: there are more ways to write a file from a shell than a pattern can catch.
const writesEnv = command =>
  command.split(/&&|\|\||[;\n]|(?<!>)\|/).some(part => WRITES.some(write => write.test(part)))

const path = input.file_path ?? input.notebook_path
const blocked = path ? isEnv(path) || isEnv(target(path)) : writesEnv(input.command ?? '')
if (blocked) {
  console.error('.env holds secrets, so only the user edits it. Tell them what to change, and carry on without it.')
  process.exit(2)
}
