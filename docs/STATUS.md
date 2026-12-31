# Status

The MVP is built, on the `feature/mvp` branch. It does everything in `docs/spec.md`, and looks like mockup B.

The docs are organized for future changes: `docs/spec.md` describes the product as it stands, and each change has a folder in `docs/changes/`.

The harness is in place: `npm run check`, hooks for git and Claude Code, and CI on GitHub. `docs/TECH_STACK.md` says what each one runs. CI hasn't run on GitHub yet.

## Setting up, once

This needs an internet connection.

1. Install [Node](https://nodejs.org) 26 (or 24.15 or later) and [uv](https://docs.astral.sh/uv/). Node 25 doesn't work.
2. To run the checks, install [gitleaks](https://github.com/gitleaks/gitleaks#installing) too. The app doesn't need it.
3. In this folder, run `npm install`. It sets up both halves of the app, including Python.

If `npm install` says "Unsupported engine", another version of Node is being used. `node --version` shows which.

## Running it

`npm run dev`, then open http://localhost:5173. Press Ctrl+C to stop. This works offline.

The first start fills the app with sample data. Your data is kept in `data/accountable.db`.

## Other commands

| Command | What it does |
|---|---|
| `npm run clear` | Empties the app, to start real work |
| `npm run seed` | Replaces everything with the sample data |
| `npm test` | Runs every test. The end-to-end tests need Chrome |
| `npm run check` | Runs every check: formatting, lint, types, gitleaks and `npm test` |
| `npm run check:quick` | The same, without the end-to-end tests |
| `npm run format` | Fixes the formatting |
| `npm run types` | Updates the frontend's types after the backend's API changes |

`clear` and `seed` save a backup in `data/backups/` first. To go back to one, stop the app and copy it over `data/accountable.db`.

If a port is taken, set `ACCOUNTABLE_PORT` (5173) or `ACCOUNTABLE_API_PORT` (8000) to another one.

## Checked

- All tests pass: rules and API, screens, and end to end in Chrome.
- The app starts with the internet blocked, and asks for nothing outside this computer.
- The dashboard and pipeline match mockup B at 1440 and 1280 pixels wide, compared in Chrome using the mockup's own data.
- A salesperson's day, worked through in Chrome with each screen checked by eye.

## Still to do

- Try `npm run dev` on Windows and Linux. It has only been run on a Mac.
- Use it for a real week of work, starting with `npm run clear` (success criterion 9 in `docs/changes/mvp/intent.md`).
- Before the first change to the database's tables, add Alembic migrations so existing data survives.
