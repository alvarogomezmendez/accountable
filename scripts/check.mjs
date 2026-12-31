// Runs every check. With --quick it leaves out the end-to-end tests.
import { endToEndTests, runAll, staticChecks, unitTests } from './steps.mjs'

const quick = process.argv.includes('--quick')
await runAll([...staticChecks, ...unitTests], quick ? [] : [endToEndTests])
