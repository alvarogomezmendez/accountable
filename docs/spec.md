# Spec: the Accountable MVP

The requirements and design for what `docs/intent.md` describes. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill in `.claude/skills/brand/`.

## Concerns

None are open. These were raised with the first draft and settled on 2026-12-30:

1. **Starting with real data:** `npm run clear` empties the database, so a real week of work doesn't start among made-up records. Importing stays out of the MVP, so records are typed in.
2. **Protecting real work:** `npm run seed` and `npm run clear` both save a backup first. Each backup has its own dated file, so running one command after the other never overwrites the copy that matters.
3. **Reopening a won or lost deal:** it clears the close date and takes the open stage's usual probability. The contact stays a customer.
4. **Deals without a close date:** allowed, and never shown as late.
5. **Setup:** Node, uv and `npm install` are needed once, with an internet connection. After that, `npm run dev` is the one command and works offline. `docs/STATUS.md` documents the two separately.
6. **Stage colors:** the four open stages take the first four brand colors in order, Won is Midnight and Lost is gray. Raspberry is only for late, overdue and delete, so a stage never looks like a warning.
7. **Contrast:** white text on Cerulean and Raspberry is hard to read when small (4.0 and 3.6 to 1, where the usual minimum is 4.5), so small white text sits on a darker version of each.
8. **Logo:** there isn't one, so the app shows the name "Accountable" in Instrument Sans.

## Requirements

### Rules for every screen

- **R1.** A sidebar links to Dashboard, Organizations, Contacts, Deals and Pipeline. `/` opens the dashboard.
- **R2.** Every section and record has its own address, so refresh, back and forward work.
- **R3.** Every change is saved to the database before the app reports it as saved. If saving fails, the screen returns to what's stored and a message says what went wrong. A form keeps what was typed.
- **R4.** Every screen has a loading state, an empty state that says what to do next, and an error state with a way to retry. An unknown record shows "Not found" with a link back to its section.
- **R5.** Money is whole US dollars, shown as `$12,500`. Charts may shorten it to `$12.5K` or `$1.2M`.
- **R6.** "Today" is the date on the computer running Accountable.

### Tables: Organizations, Contacts and Deals

- **R7.** Each table has a search box that filters as you type, ignoring case.
- **R8.** Clicking a column heading sorts by it, and clicking again reverses the order. An arrow shows the direction. Stages sort in pipeline order, and empty values come last.
- **R9.** An Add button opens a form. Each row has edit and delete, and clicking its name opens the record's page.
- **R10.** The tables stay quick with 500 contacts and 500 deals, with no paging.

| Table | Columns | Search covers | First sorted by |
|---|---|---|---|
| Organizations | Name, industry, website, contacts, open deals, open value | Name, industry, website | Name |
| Contacts | Name, organization, job title, email, phone, status | Name, organization, job title, email, phone | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Name, organization, main contact, stage | Close date |

### Organizations

- **R11.** Fields: name (required), website, industry and notes.
- **R12.** The page shows its details, contacts and deals, each linking to its own page.
- **R13.** A website typed without `https://` gets it added. Only `http` and `https` addresses are accepted.

### Contacts

- **R14.** Fields: name (required), email, phone, job title, organization, and status, which starts as Lead. An email must look like one.
- **R15.** The table can be filtered by All, Lead, Qualified or Customer. The filter combines with search and is part of the page's address.
- **R16.** The page shows their details, organization, the deals they're the main contact for, and a timeline.
- **R17.** The timeline combines their own activities with those of the deals they're currently the main contact for, including stage changes. Entries from a deal show its name and link to it.

### Deals

- **R18.** Fields: name, stage and value (all required), organization, main contact, probability and close date. Value is zero or more. Probability is a whole number from 0 to 100.
- **R19.** Each stage has a usual probability:

  | New | Qualified | Proposal | Negotiation | Won | Lost |
  |---|---|---|---|---|---|
  | 10% | 25% | 50% | 75% | 100% | 0% |

- **R20.** A deal takes its new stage's probability whenever its stage changes. On an open deal it can then be set by hand, and is kept until the next stage change. Won and Lost are always 100% and 0%.
- **R21.** When a deal becomes Won or Lost, its close date is set to today. It can be corrected by hand, but not to a future date.
- **R22.** When a deal becomes Won, its main contact becomes a customer. The same applies when a deal is added as Won, or a Won deal is given a different main contact. Nothing changes a contact's status back automatically.
- **R23.** Moving a Won or Lost deal back to an open stage clears its close date.
- **R24.** A deal is late when its stage is open and its close date is before today. A late deal has a "Late" label in the table, on its card and on its page.
- **R25.** Choosing a main contact fills in their organization if that field is empty. The two may differ if the user chooses.
- **R26.** The page shows the deal's details, links to its organization and main contact, and its timeline.

Rules R20 to R23 apply however the stage changes: by dragging, in the form or when adding a deal.

### Pipeline

- **R27.** Six columns in stage order. A card shows the deal's name, organization, value, probability and close date.
- **R28.** A card can be dropped anywhere in any column, and stays there after a refresh. Changing place within a column changes nothing else about the deal.
- **R29.** Each column has an Add button that opens the deal form at that stage. A deal that's added, or whose stage changes in the form, goes to the top of its column.
- **R30.** The board's header shows the total value and expected revenue of open deals. Each column shows its number of deals, total value and expected revenue. All of them update the moment a card is dropped.
- **R31.** Cards can also be moved with the keyboard. Clicking a card opens the deal.

### Activities and follow-ups

- **R32.** From a contact's or deal's page you can log a note, call or email with a description (required), when it happened (starts as now, and can't be in the future) and an optional follow-up date.
- **R33.** Something that still needs doing is recorded as a follow-up date. A follow-up is open until it's marked done, on the dashboard or in the timeline, and can be reopened.
- **R34.** Timelines run newest first by when things happened. Activities can be edited and deleted.
- **R35.** Every stage change adds an entry such as "Moved from Proposal to Negotiation" by itself. These entries can't be edited or deleted, so the history stays true.

### Dashboard

- **R36.** Four headline figures: revenue won this month, deals won this month, open pipeline and expected revenue. The first two also show last month's figure.
- **R37.** A line chart of revenue won, and a bar chart of deals won, for each of the last 12 months including this one. Months with none show zero.
- **R38.** A visual of the open pipeline by stage, with each stage's value and expected revenue.
- **R39.** A sales funnel from New to Won, showing the total value of the deals that reached each stage. It covers open deals and those closed in the last 12 months.
- **R40.** Follow-ups: every open one, overdue first, then by date. Each shows its description, the contact or deal, its date, and whether it's overdue, due today or upcoming. It can be marked done there. A long list scrolls, and none are left out. A link beside the page's title, such as "3 overdue, 2 due today", jumps to the list. It leaves out a count of zero, and isn't shown when both are zero.
- **R41.** Recent activity: the latest 10 activities and stage changes, each linking to its contact or deal.
- **R42.** Figures are up to date each time the dashboard opens.

How the figures are worked out:

- **Expected revenue** is the sum of value times probability for open deals, rounded to the dollar once, after adding up. In the Won and Lost columns it uses 100% and 0%.
- **Month won** is the month of the close date of a deal whose stage is Won.
- **Reached a stage** means the deal is now at that stage or a later one. A lost deal counts up to the last open stage it was in, and a deal that skipped stages counts in each one it skipped. A deal dragged forward by mistake and moved back leaves no trace in the funnel.

### Deleting

- **R43.** Deleting always asks first, names the record and gives the actual numbers, such as "Its 3 contacts and 2 deals will be kept, without an organization."

| Deleting | Kept and unlinked | Deleted with it |
|---|---|---|
| Organization | Its contacts and deals | Nothing |
| Contact | Deals they're the main contact for | Their own activities and follow-ups |
| Deal | Its organization and contact | Its activities, follow-ups and stage changes |
| Activity | Its contact or deal | Its follow-up |

- **R44.** Deleting a Won deal also warns that its revenue will leave the dashboard.

### Data and running it

- **R45.** `npm run dev` starts everything and prints one address to open. If a port is taken, it says so clearly.
- **R46.** The first start creates the database and fills it with sample data. Later starts leave the data alone, including an empty database after `npm run clear`.
- **R47.** `npm run seed` replaces everything with the sample data, after saving a backup in `data/backups/` with the date and time in its name. It prints where the backup is.
- **R48.** Once set up, nothing needs the internet. Fonts and icons are part of the app.
- **R49.** `npm run clear` empties the database, after saving a backup in the same way. Every screen then shows its empty state, and the dashboard shows zeros.

### Not included

Everything the intent leaves out: sign-in and several users, dark mode, phone layouts, AI, integrations, other currencies, extra reports, tags, custom fields, custom stages, importing and exporting.

## Design

### How it fits together

```
Browser (React)  →  Vite dev server, port 5173  →  /api  →  FastAPI, port 8000  →  data/accountable.db
```

- Both servers listen on this computer only. Vite passes `/api` to the backend, so the browser uses one address.
- **The backend owns the rules** in R19 to R23, deletion and the dashboard's figures. The frontend calculates only the pipeline's totals, so they can change the moment a card is dropped.
- Each change, with everything it causes, is one database transaction. A deal can't become Won without its stage entry.
- The database's location can be set with the `ACCOUNTABLE_DB` environment variable. The tests use this to keep away from real data.

### Data model

All four tables have an `id`, and `created_at` and `updated_at` times. Times are stored in UTC and shown in local time. Close and follow-up dates are plain dates.

**organizations:** `name`, `website`, `industry`, `notes`

**contacts:** `name`, `email`, `phone`, `job_title`, `organization_id` (optional), `status` (`lead`, `qualified`, `customer`)

**deals**

| Column | Notes |
|---|---|
| `name`, `value` | `value` is whole dollars |
| `organization_id`, `contact_id` | Optional |
| `stage` | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| `last_open_stage` | The open stage it's in or was last in, for the funnel. Starts as `new` if added as Won or Lost |
| `probability` | 0 to 100 |
| `close_date` | Optional. Expected while open, actual once closed |
| `position` | Its place in the column, from 0 at the top |

**activities**

| Column | Notes |
|---|---|
| `type` | `note`, `call`, `email` or `stage_change` |
| `contact_id`, `deal_id` | Exactly one is set |
| `description` | Empty for a stage change |
| `from_stage`, `to_stage` | Only for a stage change |
| `occurred_at` | When it happened |
| `follow_up_date`, `done` | `done` only means something with a follow-up date |

- Late, overdue and expected revenue are calculated when needed and never stored.
- The database checks the allowed stages, statuses and types, the ranges for value and probability, and that an activity has exactly one parent.
- SQLite doesn't enforce links between tables unless told to with raw SQL, which the stack rules out. The backend therefore checks that linked records exist, and unlinks or deletes them itself inside the transaction.
- The tables are created when the database is new. The first later change to them should bring in Alembic migrations, so existing data survives.

### API

JSON under `/api`. FastAPI publishes the full description at `/docs` on port 8000.

| Endpoint | Purpose |
|---|---|
| `GET, POST /organizations`, `/contacts`, `/deals` | List all, or add one. Lists include linked names and counts |
| `GET, PATCH, DELETE /organizations/{id}` and the same for contacts and deals | One record. `GET` includes linked records and the numbers the delete message needs |
| `POST /deals/{id}/move` | `stage` and `before_deal_id` (empty for the end of the column). Returns the updated deal |
| `GET /contacts/{id}/timeline`, `GET /deals/{id}/timeline` | Timeline, newest first |
| `POST /activities`, `PATCH, DELETE /activities/{id}` | Log, edit, mark done or delete. Refused for stage changes |
| `GET /dashboard` | Every figure and list on the dashboard |

- Search, sorting and the status filter happen in the browser, which is quick at this size.
- If `PATCH` sends a new stage with a probability or close date, those are used instead of the automatic ones, within R20 and R21.
- Errors are `404` for an unknown record and `422` for invalid input, with a plain message for each field.
- Moving a card renumbers the affected columns in the same transaction, so places never clash.

### Frontend

| Address | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations`, `/organizations/:id` | Table, page |
| `/contacts?status=lead`, `/contacts/:id` | Table with its filter, page |
| `/deals`, `/deals/:id` | Table, page |
| `/pipeline` | Board |

| Need | Library | Why |
|---|---|---|
| Pages | React Router | The usual choice |
| Loading and saving data | TanStack Query | Refreshes what changed, and undoes a failed change |
| Tables | TanStack Table | Search and sorting, with full control of the look |
| Drag and drop | `@hello-pangea/dnd` | Made for boards like this, and includes keyboard moves. Its last release was February 2025, but it supports React 19. dnd-kit's newer React package is still at version 0.x |
| Charts | Recharts | Covers the line, bar and pipeline charts |
| Forms | React Hook Form | Field errors without custom code |
| Dialogs, menus, pickers | Radix UI | Handles keyboard and screen readers |
| Styling | Tailwind CSS | Brand colors defined once as theme values |
| Fonts | Fontsource | The brand's Google Fonts, bundled to work offline |

- One form for each kind of record, used for both adding and editing, in a panel that slides in from the right. Pickers for organizations and contacts can be searched by typing.
- When a card is dropped, the board and its totals change at once, then the move is saved. If that fails, the card goes back and a message says why.

### Look and feel

Light mode, designed for 1440 pixels wide and usable from 1280.

**The chosen mockup is B, Color:** `docs/mockups/mockup-b-color.html`, with screenshots of its dashboard and pipeline beside it. Chosen on 2026-12-30 over A (calm and spacious) and C (compact, with follow-ups first).

- What it does best: it's the most striking of the three, and the blocks sized by value show at once where the money is in the pipeline.
- What it gives up: the follow-ups list sits below the first screen, so a link beside the title shows what's overdue or due today. There's also a lot of color for a screen used every day.

The app should match the mockup. Where the mockup and the requirements above differ, the requirements win.

**Fonts**

- Instrument Sans for headings and text.
- JetBrains Mono for money, percentages, dates in tables and headline figures, so digits line up.
- Instrument Serif only for an accent. The dashboard and pipeline don't use it.

**Colors**

| Use | Color |
|---|---|
| Page background, panels | `#F0F4F5`, white |
| Text | Midnight `#073B4C` |
| Quieter text | `#4A6B78` |
| Main buttons, revenue won | Sea Green `#06D6A0`, Midnight text |
| New, Qualified, Proposal | Sea Green `#06D6A0`, Marigold `#FFC145`, Coral `#F78C6B`, Midnight text |
| Negotiation | Cerulean `#118AB2`, white text |
| Won, Lost | Midnight with white text and a check, gray `#9FB3BB` with Midnight text |
| Late, overdue, delete | Raspberry `#EF476F`, white text |

- Where a brand color is used for small text, or sits behind small white text, use its darker version. Each has at least 4.5 to 1 contrast on white and on the page background: Sea Green `#037C5D`, Marigold `#8A6825`, Coral `#A15B46`, Cerulean `#0F7799`, Raspberry `#C43A5B`.
- Color is never the only signal. Stages, statuses and late deals always have a text label too.
- Contact statuses are quiet labels in neutral colors, so they aren't mistaken for stages.

**Layout**

- A white sidebar on the left with the name at the top. The current section is a Midnight block with white text. Each page has a large, bold title, with its main action at the top right.
- Solid brand color is kept for the pipeline's stages, the charts, buttons and labels. Everything else is a white panel or the page background.
- Panels are white and rounded with no outline, set apart by the background and a soft shadow. No borders on one edge of a panel, no line across the top of the page, and no gradient fills.
- **Dashboard**, from top to bottom:
  1. The title, with the follow-ups link beside it as a Raspberry and a Marigold label, so overdue work shows on the first screen. Then the four headline figures in large type, straight on the page background.
  2. The open pipeline as four solid blocks, one per stage, as wide as their share of the value. Each shows its name, number of deals, value and expected revenue, and opens the pipeline. A block never gets too narrow for its text, however small its share.
  3. Revenue won, wide, as a Midnight line over solid Sea Green, beside the funnel as five columns in their stage colors.
  4. Follow-ups, recent activity and deals won, side by side. The follow-ups heading gives the number open and overdue, and a partly visible last row shows that the list scrolls.
- **Record pages:** details and linked records on the left, the timeline with its "Log activity" form on the right.
- **Pipeline:** the six columns fill the width, and each scrolls by itself. A column is a light tint of its stage's color, under a solid block with its name, number of deals, total, expected revenue and Add button. Cards are white and lead with the deal's value. Late cards have a Raspberry "Late" label.
- Negotiation's blocks use the darker Cerulean, because they carry small white text.
- Motion is short and useful: a card lifting, a panel sliding in, charts drawing once. It's turned off for people who ask their computer to reduce motion.

**Wording**

Plain business English with short labels and no exclamation marks: "Add deal", "Log activity", "Mark done", "Delete organization". Messages say what happened and what to do: "Couldn't save the deal. Check that Accountable is still running, then try again."

### Sample data

- About 25 organizations across at least six industries, 60 contacts, 70 deals and 150 activities, as a business selling services such as consulting, design and training would have.
- Names are made up, emails use `example.com` addresses, and phone numbers use the 555-01xx range.
- Dates are worked out from the day it's loaded, so there are always wins and losses across the last 12 months, deals closing in the months ahead, about five late deals, and follow-ups that are overdue, due today and upcoming.
- It follows the same rules as real data: the main contact of a won deal is a customer, and stage histories match each deal's stage.
- It's the same every time apart from the dates, so tests can rely on it.

## How we'll know it works

`docs/plan.md` will list the tests. They need to cover each success criterion in `docs/intent.md`:

| Criterion | Requirements | Checked by |
|---|---|---|
| 1. Starts with one command | R1, R45, R46, R48 | End-to-end test, and a start by hand with the internet off |
| 2. Add, search, sort, edit, delete, reset | R3, R7 to R9, R11 to R14, R18, R43 to R47, R49 | Backend and end-to-end tests, including a restart |
| 3. Status filter and linked records | R12, R15, R16, R26 | End-to-end tests |
| 4. Pipeline | R19 to R24, R27 to R31 | Backend tests for the rules, end-to-end tests for dragging |
| 5. Timelines and follow-ups | R17, R32 to R35, R40 | Backend and end-to-end tests |
| 6. Dashboard figures | R36 to R42 | Backend tests against a small set of data worked out by hand |
| 7. Look | Look and feel | Screenshots compared with the chosen mockup and the brand |
| 8. Used in a real browser | All | A full run through in Chrome, with no console errors |
| 9. A full week without a spreadsheet | All | A one-week trial after the build, starting with `npm run clear` |
