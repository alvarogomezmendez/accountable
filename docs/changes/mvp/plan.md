# Plan: build the Accountable MVP

Builds what `docs/spec.md` describes, on the `feature/mvp` branch. R numbers are the spec's requirements. The look is mockup B, in `docs/mockups/mockup-b-color.html`, and the brand skill applies to all UI work.

**Before starting:** install Node 26 (or 24.15 or later). This computer has Node 25.4, which the current Vitest and jsdom don't support. uv downloads Python 3.12 by itself.

## Files that change

Everything is new unless marked. `README.md`, `docs/intent.md`, `docs/spec.md` and the mockups stay as they are.

**Repo root**

- `package.json`, `package-lock.json`: the `frontend` workspace and the commands `dev`, `test`, `seed`, `clear` and `types`. It states the Node versions that work. After `npm install`, it runs `uv sync`, so one install sets up both halves.
- `.npmrc`: makes `npm install` stop with a clear message on an unsupported Node version, instead of only warning.
- `pyproject.toml`, `uv.lock`, `.python-version`: Python 3.12, FastAPI, Uvicorn and SQLAlchemy, with pytest and httpx for tests.
- `playwright.config.ts`: installed Chrome, 1440 by 900, up to three workers.
- `scripts/dev.mjs`: checks that both ports are free, starts the backend, waits until it answers, starts Vite, then prints one address. It stops both together. Ports and database come from environment variables, so the tests use the same script.
- `scripts/test.mjs`: runs the backend and frontend unit tests at the same time, then the end-to-end tests. It fails if any of them fails, or if the generated types are out of date.

**Backend, `backend/app/`**

- `main.py`: the app, its routes under `/api`, a health check, and plain error messages for each field.
- `db.py`: the four tables with their checks, the connection, and creating the database when it's new.
- `clock.py`: today's date and the current time, in one place so tests can set them.
- `rules.py`: stage changes, probabilities, close dates, customers, lateness, card places and rounding (R19 to R24, R28, R29).
- `schemas.py`: what each request accepts and each response returns.
- `routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`: the endpoints, including unlinking on delete.
- `sample_data.py`: the sample records, dated from the day they're loaded.
- `manage.py`: the seed and clear commands, with their backup, and writing out the API's description for `npm run types`.
- Tests in `backend/tests/`.

**Frontend, `frontend/`**

- `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`: Vite with React, Tailwind and Vitest, passing `/api` to the backend.
- `src/main.tsx`, `src/App.tsx`: addresses, sidebar and page layout.
- `src/styles.css`: brand colors, fonts, shadows and reduced motion, defined once.
- `src/api-types/`: types generated from the backend by `npm run types`, never edited by hand.
- `src/api.ts`, `src/queries.ts`: calls to the backend, and loading and saving.
- `src/lib/`: `format.ts` (money and dates), `stages.ts` (names, colors, usual probabilities), `totals.ts` (the board's figures), `board.ts` (moving a card).
- `src/components/`: table, side panel, form fields, searchable picker, delete dialog, labels, timeline, activity form, messages, and the loading, empty and error states.
- `src/forms/`: one form each for organizations, contacts and deals. The deal form fills in the organization from the contact (R25).
- `src/pages/`: Dashboard, Organizations, Organization, Contacts, Contact, Deals, Deal, Pipeline and Not found.
- `src/charts/`: revenue line, deals won bars, stage blocks and funnel.
- Unit tests sit beside the files they test.

**End-to-end tests, `e2e/`**

- `fixtures.ts`: gives each worker its own ports and its own temporary database.
- One test file per area, listed under Proof.

**Docs**

- `docs/STATUS.md` (edit): setup, how to run the app, the commands, and what's done.

**Additions to the spec's libraries**

- `cmdk`, inside a Radix popover, for the organization and contact pickers. Radix UI has no searchable picker.
- `@hey-api/openapi-ts`, to generate the frontend's types from the backend. The better known `openapi-typescript` only supports TypeScript 5.

**What the backend sends**

The endpoints are in the spec. These are the fields, so the screens can be built without guessing. A link is an `id` and a `name`, or empty.

- **Organization in a list:** `id`, `name`, `website`, `industry`, `contact_count`, `open_deal_count`, `open_value`.
- **Organization page:** the same, plus `notes`, `contacts` and `deals`.
- **Contact in a list:** `id`, `name`, `job_title`, `email`, `phone`, `status`, and `organization` as a link.
- **Contact page:** the same, plus `deals`, `activity_count` and `open_follow_up_count`.
- **Deal, in a list, on the board and after a move:** `id`, `name`, `value`, `stage`, `probability`, `close_date`, `late`, `position`, and `organization` and `contact` as links.
- **Deal page:** the same, plus `activity_count` and `open_follow_up_count`.
- **Activity:** `id`, `type`, `description`, `from_stage`, `to_stage`, `occurred_at`, `follow_up_date`, `done`, and `contact` and `deal` as links, one of them empty.
- **Dashboard:**
  - `today`
  - `this_month` and `last_month`, each with `revenue` and `deals`
  - `open`, with `count`, `value` and `expected`
  - `stages`: the four open stages, each with `stage`, `count`, `value` and `expected`
  - `months`: 12, oldest first, each with `month`, `revenue` and `deals`
  - `funnel`: New to Won, each with `stage` and `value`
  - `follow_ups`: activities, each with a `state` of `overdue`, `today` or `upcoming`
  - `recent`: up to 10 activities
- **Error:** a `message`, and `fields` with a message for each field that's wrong.
- **Moving a deal before a card that's no longer in that column** is refused with `422`, and the board loads again.
- **`GET /api/health`** answers when the backend is ready. The start script uses it.

## Order of work

Each phase ends with its tests passing and the app working, which makes it a good point to commit. Commits are left to you.

Every phase that adds a screen also ends with a look check: screenshots at 1440 and 1280 pixels wide, compared with mockup B and the brand, with differences fixed before moving on.

**Phase 1: a skeleton that runs**

1. Set up both halves, the commands and the start script.
2. Add the brand colors and fonts, the sidebar, and an empty page for each section.
3. Get one test running of each kind: backend, frontend and end-to-end.
4. Try the riskiest library early: a throwaway board with `@hello-pangea/dnd`, dragged by Playwright and by keyboard. If it fails with this version of React, switch to `@dnd-kit/core` and tell you.
5. Done when `npm install`, `npm run dev` and `npm test` all work from a clean copy of the repo.

**Phase 2: data and rules (backend only)**

1. Tables and their checks, then the rules, each with its tests.
2. Endpoints for organizations, contacts, deals and activities, including moving, deleting and timelines.
3. Dashboard figures, tested against a small set of deals worked out by hand.
4. Sample data, then seed and clear with their backups.
5. Generate the frontend's types.
6. Done when every backend test under Proof passes.

**Phase 3: organizations, from table to database**

1. The shared table, side panel, fields, delete dialog and messages, built for organizations.
2. Loading, empty and error states from the start, so they aren't an afterthought.
3. Done when organizations can be added, found, sorted, edited and deleted, and survive a restart. Stop here to judge the table and form before two more screens reuse them.

**Phase 4: contacts and deals**

1. The searchable picker, then contacts with the status filter.
2. Deals, with the stage, probability and close date rules showing in the form.
3. Done when both do everything organizations do.

**Phase 5: record pages and timelines**

1. The three record pages with their linked records.
2. The timeline and the activity form, including follow-ups, marking done and reopening.
3. Done when a contact's timeline shows their deals' activity and stage changes.

**Phase 6: pipeline**

1. The board as in mockup B, with cards, late labels and an Add button in each column.
2. Dragging by mouse and keyboard, with totals that change at once and a card that goes back if saving fails.
3. Moves are saved one at a time, in order, so quick drags can't overtake each other.
4. Done when a card dropped anywhere is still there after a refresh.

**Phase 7: dashboard**

1. Headline figures, stage blocks, line chart, funnel and bar chart.
2. Follow-ups with their link beside the title, and recent activity.
3. The empty dashboard, as it looks after `npm run clear`: zeros, four equal blocks and a prompt to add a deal.
4. Done when every figure matches the data and the page matches mockup B.

**Phase 8: finish and check**

1. Look at all the screens together, now that they're finished, for anything inconsistent between them.
2. Go through all 49 requirements and the success criteria one by one.
3. Use the whole app in Chrome as a salesperson would, checking each screen by eye.
4. Update `docs/STATUS.md`.

## Risks

**Most likely to cause trouble**

- **New major versions.** TanStack Table 9, React Router 8, Vite 8, Vitest 5 and TypeScript 7 may differ from older examples. Read the current docs before using each one, and keep exact versions in the lock files.
- **Drag and drop.** `@hello-pangea/dnd` hasn't had a release since February 2025, and dragging is awkward to test. Phase 1 tries it before anything depends on it. The code that works out a card's new place is separate, so changing library would affect one page.
- **The board and the backend disagreeing.** The board works out its totals before the save finishes. Both sides round halves up using the same sum, because Python's own `round` treats halves differently. After each move, the board loads the saved data again.

**Most damaging if it goes wrong**

- **Losing real data.** Seed and clear save the backup first and stop if it fails. They then replace the rows in one transaction, so a failure leaves the old data in place. Tests never use `data/`, and one test checks that.
- **A half-finished change,** such as a Won deal without its timeline entry. Each request is one transaction, and a test makes one fail partway.
- **Links to deleted records.** SQLite isn't enforcing them, so every delete has a test that looks for leftovers.

**Easy to get wrong**

- **Dates.** Close dates are plain dates and never pass through a time zone. Activity times are stored in UTC and shown in local time. Late-evening tests cover the difference.
- **Sample data on awkward days,** such as January 1 or February 29. It's tested from several start dates.
- **The two halves drifting apart.** The frontend's types come from the backend, and `npm test` fails if they're out of date.
- **Clearing a field or leaving it alone.** Forms send only what changed, and an empty value clears the field.
- **Stopping the app on Windows,** where a server can be left running. The start script stops both, but I can only test this on a Mac. Someone needs to try it on Windows and Linux before criterion 1 is fully met.
- **Working offline.** After setup, starting the app must not check for packages. The end-to-end tests fail if a page asks for anything outside this computer.

**What this could break:** nothing that exists, since there's no app yet. Port 5173 or 8000 may be in use by another project, and the start script says so.

**Decided against**

- Database migrations now. The spec leaves them until the tables first change.
- Search and sorting in the backend, which a few hundred records don't need.
- A shared package for the stage rules. The frontend repeats only the names, colors and usual probabilities.

## Proof

`npm test` runs everything below and fails if anything fails. Tests are written along with the code they check. The R numbers show which requirements each one covers.

**Backend unit tests (pytest)**

- `test_rules.py` *(R6, R19, R20, R21, R22, R23, R24)*
  - Each stage gives its usual probability. One set by hand stays until the stage changes. Won and Lost stay at 100% and 0%.
  - Won and Lost set today's date, a past date can be typed instead, and a future one is refused.
  - Reopening clears the close date and leaves the contact a customer.
  - The main contact becomes a customer when a deal is won, added as Won, or given a new contact while Won. Saving a Won deal again doesn't undo a status changed by hand.
  - All of this holds for moving, editing and adding.
  - Late means open with a close date before today. Today's date, or no date, isn't late.
  - Halves round up, once, after adding up.
- `test_moves.py` *(R28, R29)*: to the top, middle and end; up and down in the same column; to an empty column. Places have no gaps or repeats. A move within a column adds no timeline entry and keeps the probability. A new deal goes to the top. A move before a card that has left the column is refused.
- `test_records.py` *(R11, R13, R14, R18)*: add, read, edit and clear fields. Required fields, email, website and number checks. Unknown records give 404. Lists have the right counts.
- `test_deletes.py` *(R43)*: each row of the spec's delete table, the numbers for the message, and no leftover links.
- `test_activities.py` *(R17, R32, R33, R34, R35)*: newest first. A contact's timeline includes their current deals. No future times. Done and reopened. Stage entries can't be edited or deleted.
- `test_dashboard.py` *(R36, R37, R38, R39, R40, R41)*: every figure against the hand-worked set, including months with none, a skipped stage, a lost deal, a deal moved forward and back, the 12-month edge and an empty database. Follow-ups are in order with none left out. Recent activity stops at 10.
- `test_sample_data.py` *(R46)*: the spec's amounts and variety, from several start dates including January 1 and February 29. It follows the app's own rules.
- `test_manage.py` *(R46, R47, R49)*: the first start fills the database and later starts leave it alone, even when empty. Seed and clear make separate backups that open correctly. A failed backup changes nothing.
- `test_transactions.py` *(R3)*: a change that fails partway leaves nothing behind.

**Frontend unit tests (Vitest)**

- `format.test.ts` *(R5)*: money, short money, dates, no date and local time.
- `totals.test.ts` *(R30)*: column and board figures, with the same rounding cases as the backend.
- `board.test.ts` *(R28)*: where a card lands, and which card it goes before.
- `table.test.tsx` *(R7, R8)*: search ignores case, headings sort both ways, stages sort in order and empty values come last.
- `forms.test.tsx` *(R3, R25)*: required fields, messages from the backend, only changed fields sent, and the contact filling in the organization only when it's empty.
- `states.test.tsx` *(R4, R40)*: loading, empty, error with retry, and the follow-ups link leaving out zeros.

**End-to-end tests (Playwright, in Chrome)**

Each one also fails on a browser console error or a request to the internet *(R48)*.

- `start.spec.ts` *(R1, R3, R45, R46; criteria 1 and 2)*: the start command opens on the dashboard with sample data on every section. Changes survive a refresh and a full restart. A taken port gives a clear message.
- `navigation.spec.ts` *(R2, R4)*: every section and record opens from its address. Refresh, back and forward work, including with the status filter on. An unknown record or address shows "Not found" with a link back.
- `organizations.spec.ts` *(R7, R8, R9, R12, R43; criteria 2 and 3)*: add, search, sort, edit and delete from the table, with the right numbers in the delete message. The page's contacts and deals open.
- `contacts.spec.ts` *(R9, R15, R16, R43; criteria 2 and 3)*: the same for contacts, and the status filter works with search and stays after a refresh.
- `deals.spec.ts` *(R3, R9, R24, R26, R43, R44; criteria 2 and 3)*: the same for deals. Late labels show in the table and on the page. Deleting a Won deal warns that its revenue will leave the dashboard, and other deals don't. A failed save keeps what was typed.
- `pipeline.spec.ts` *(R3, R27, R28, R29, R30, R31; criterion 4)*: drag between columns and within one, by mouse and by keyboard. Totals change before the save finishes. The card's place stays after a refresh, and the deals list agrees. Add in a column. Late labels show. Clicking a card opens the deal. A failed move goes back with a message.
- `timeline.spec.ts` *(R17, R32, R33, R34, R35; criterion 5)*: log, edit and delete each type. A stage change appears by itself. A contact shows their deals' activity, linked to the deal.
- `dashboard.spec.ts` *(R22, R36, R40, R41, R42; criteria 5 and 6)*: winning a deal changes the figures, the right month and the contact's status. A new follow-up appears, moves the counts, and leaves when marked done. The follow-ups link brings the list into view. Recent activity shows 10 entries, and each opens its contact or deal. Figures match the pipeline's.
- `reset.spec.ts` *(R47, R49; criterion 2)*: clear shows empty screens and zeros, stays empty after a restart, and seed brings the sample data back.
- `speed.spec.ts` *(R10)*: with 500 contacts and 500 deals, search results and a new sort order each show within 200 milliseconds. It runs by itself, so other tests don't slow it down.

**Checked by hand**

- The look check at the end of each phase, and the final pass. *(R37 to R39, criterion 7)*
- Start with the internet off, after setup. *(R48, criterion 1)*
- The full run through in Chrome. *(criterion 8)*
- The start command on Windows and Linux, by someone with those computers. *(R45, criterion 1)*
- A week of real use, starting with `npm run clear`. *(criterion 9)*
