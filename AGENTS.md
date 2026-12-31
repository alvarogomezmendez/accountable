# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today, and it's the authority on what the product does.

- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written here. Read it before writing or changing any code, and follow it
- `docs/STATUS.md`: how to run it, and what's done so far
- `docs/REVIEW.md`: what to check when reviewing a change
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what and why) and `plan.md` (how)

Only read the folder in `docs/changes/` for the change you're working on, which is the one named after the current branch. The others are history, and may no longer match the product.

## Checks

`npm run check` runs everything: formatting, lint, types, gitleaks, the unit tests with at least 80% coverage, and the end-to-end tests in Chrome. It fails if any of them fails. Run it before you call a piece of work done, and fix what fails, without weakening a rule. If a rule doesn't suit the project, ask first.

- `npm run check:quick` leaves out the end-to-end tests. Use it while you work
- `npm run format` fixes the formatting

Each commit formats the staged files, then runs lint, types and gitleaks (`lefthook.yml`). Don't skip it with `--no-verify`. Never edit `.env`: tell the user what to change instead.

Update `docs/STATUS.md` when you finish a piece of work
