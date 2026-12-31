// Runs every test: the quick ones side by side, then the end-to-end tests.
import { endToEndTests, runAll, unitTests } from './steps.mjs'

await runAll(unitTests, [endToEndTests])
