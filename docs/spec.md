# Spec: Accountable

What Accountable is and does today. This is the authority on the product: if the code and this file disagree, one of them is wrong. A change to what the product does includes a change to this file.

The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill in `.claude/skills/brand/`.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard:** how sales are going at a glance, and what needs doing next.
- **Organizations:** the companies we do business with.
- **Contacts:** the people we deal with. A lead is a contact with the Lead status, so there's no separate list of leads.
- **Deals:** the potential sales, with each one's stage, value and close date.
- **Pipeline:** the deals as cards on a board, one column per stage.

Notes, calls, emails and follow-ups are logged as activities on a contact or a deal.

### Who it's for

One salesperson at a small business that sells services to other companies, using Accountable every day. They have up to a few hundred contacts and deals, and should be able to run a full week of work without going back to a spreadsheet.

### Limits

- It runs locally, with one command that is meant to work on Mac, Linux and Windows.
- It's made for the current version of Chrome, on a laptop or desktop screen.
- It has none of these: sign-in or several users, a record of who did what, dark mode, a layout for phones, AI features, email, calendar or phone integrations, currencies other than US dollars, reports beyond the dashboard, tags, custom fields, custom stages, importing or exporting.

## Requirements

Each requirement keeps its number for good, so other documents can refer to it. New ones carry on from the last number.

### Rules for every screen

- **R1.** A sidebar links to Dashboard, Organizations, Contacts, Deals and Pipeline. `/` opens the dashboard.
- **R2.** Every section and record has its own address, so refresh, back and forward work.
- **R3.** Every change is saved to the database before the app reports it as saved, and is still there after a refresh or a restart. If saving fails, the screen returns to what's stored and a message says what went wrong. A form stays open and keeps what was typed.
- **R4.** Every screen has a loading state, an empty state that says what to do next, and an error state with a way to retry. An unknown record shows "Not found" with a link back to its section, and an unknown address shows it with a link to the dashboard.
- **R5.** Money is whole US dollars, shown as `$12,500`. Charts may shorten it to `$12.5K` or `$1.2M`.
- **R6.** "Today" is the date on the computer running Accountable.

### Tables: Organizations, Contacts and Deals

- **R7.** Each table has a search box that filters as you type, ignoring case. The number of records shows beside it.
- **R8.** Clicking a column heading sorts by it, and clicking again reverses the order. An arrow shows the direction. Stages sort in pipeline order, statuses sort Lead, Qualified, Customer, and empty values come last.
- **R9.** An Add button opens a form. Each row has edit and delete, and clicking its name opens the record's page.
- **R10.** With 500 contacts and 500 deals, search results and a new sort order each show within 200 milliseconds, with no paging.

| Table | Columns | Search covers | First sorted by |
|---|---|---|---|
| Organizations | Name, industry, website, contacts, open deals, open value | Name, industry, website | Name |
| Contacts | Name, organization, job title, email, phone, status | Name, organization, job title, email, phone | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Name, organization, main contact, stage | Close date |

### Organizations

- **R11.** Fields: name (required), website, industry and notes.
- **R12.** The page shows its open value, number of open deals and number of contacts, then its details, contacts and deals, each linking to its own page. A contact or deal added from here starts with this organization filled in.
- **R13.** A website typed without `https://` gets it added. Only `http` and `https` addresses are accepted.

### Contacts

- **R14.** Fields: name (required), email, phone, job title, organization, and status, which starts as Lead. An email must look like one.
- **R15.** The table can be filtered by All, Lead, Qualified or Customer. The filter combines with search and is part of the page's address.
- **R16.** The page shows their status, details, organization, the deals they're the main contact for, and a timeline. A deal added from here starts with this contact and their organization filled in.
- **R17.** The timeline combines their own activities with those of the deals they're currently the main contact for, including stage changes. Entries from a deal show its name and link to it.

### Deals

- **R18.** Fields: name, stage and value (all required), organization, main contact, probability and close date. Value is zero or more. Probability is a whole number from 0 to 100.
- **R19.** Each stage has a usual probability:

  | New | Qualified | Proposal | Negotiation | Won | Lost |
  |---|---|---|---|---|---|
  | 10% | 25% | 50% | 75% | 100% | 0% |

- **R20.** A deal takes its new stage's probability whenever its stage changes. On an open deal it can then be set by hand, and is kept until the next stage change. Won and Lost are always 100% and 0%.
- **R21.** When a deal becomes Won or Lost, its close date is set to today. It can be corrected by hand, but not to a future date, and a Won or Lost deal can't be left without one.
- **R22.** When a deal becomes Won, its main contact becomes a customer. The same applies when a deal is added as Won, or a Won deal is given a different main contact. Nothing changes a contact's status back automatically, including reopening the deal.
- **R23.** Moving a Won or Lost deal back to an open stage clears its close date. In the form, a new expected date can be given at the same time.
- **R24.** A deal is late when its stage is open and its close date is before today. A late deal has a "Late" label wherever it's listed, on its card and on its page. An open deal doesn't need a close date, and one without a date is never late.
- **R25.** Choosing a main contact fills in their organization if that field is empty. The two may differ if the user chooses.
- **R26.** The page shows the deal's stage, value, probability, expected revenue and close date, links to its organization and main contact, and its timeline.

Rules R20 to R23 apply however the stage changes: by dragging, in the form or when adding a deal.

### Pipeline

- **R27.** Six columns in stage order. A card shows the deal's name, organization, value, probability and close date.
- **R28.** A card can be dropped anywhere in any column, and stays there after a refresh. Changing place within a column changes nothing else about the deal.
- **R29.** Each column has an Add button that opens the deal form at that stage. A deal that's added, or whose stage changes in the form, goes to the top of its column.
- **R30.** The board's header shows the total value and expected revenue of open deals. Each column shows its number of deals, total value and expected revenue. All of them update the moment a card is dropped.
- **R31.** Cards can also be moved with the keyboard, and each move is announced to screen readers. Clicking a card opens the deal.

### Activities and follow-ups

- **R32.** From a contact's or deal's page you can log a note, call or email with a description (required), when it happened (starts as now, and can't be in the future) and an optional follow-up date.
- **R33.** Something that still needs doing is recorded as a follow-up date. A follow-up is open until it's marked done, on the dashboard or in the timeline. It can be reopened in the timeline.
- **R34.** Timelines run newest first by when things happened. Activities can be edited and deleted.
- **R35.** Every stage change adds an entry such as "Moved from Proposal to Negotiation" by itself. These entries can't be edited or deleted by hand, so the history stays true.

### Dashboard

- **R36.** Four headline figures: revenue won this month, deals won this month, open pipeline and expected revenue. The first two also show last month's figure.
- **R37.** A line chart of revenue won, and a bar chart of deals won, for each of the last 12 months including this one. Months with none show zero.
- **R38.** A visual of the open pipeline by stage, with each stage's number of deals, value and expected revenue. It opens the pipeline.
- **R39.** A sales funnel from New to Won, showing the total value of the deals that reached each stage. It covers open deals and those closed in the last 12 months, the same months as the charts.
- **R40.** Follow-ups: every open one, overdue first, then by date. Each shows its description, the contact or deal, its date, and whether it's overdue, due today or upcoming. It can be marked done there. A long list scrolls, and none are left out. A link beside the page's title, such as "3 overdue, 2 due today", jumps to the list. It leaves out a count of zero, and isn't shown when both are zero.
- **R41.** Recent activity: the latest 10 activities and stage changes, each linking to its contact or deal.
- **R42.** Figures are up to date each time the dashboard opens.

How the figures are worked out:

- **Expected revenue** is the sum of value times probability for open deals, rounded to the dollar once, after adding up. Halves round up. In the Won and Lost columns it uses 100% and 0%.
- **Month won** is the month of the close date of a deal whose stage is Won.
- **Reached a stage** means the deal is now at that stage or a later one. A lost deal counts up to the last open stage it was in, and a deal that skipped stages counts in each one it skipped. A deal dragged forward by mistake and moved back leaves no trace in the funnel.

### Deleting

- **R43.** Deleting always asks first. For a record, it names it and gives the actual numbers, such as "Its 3 contacts and 2 deals will be kept, without an organization." For an activity, it quotes the description.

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
- **R47.** `npm run seed` replaces everything with the sample data, after saving a backup in `data/backups/`. The backup has the date and time in its name, and never overwrites an earlier one. The command prints where the backup is. If anything fails, including the backup, the data is left as it was.
- **R48.** Setup needs the internet once. After that, nothing does. Fonts and icons are part of the app.
- **R49.** `npm run clear` empties the database, to start real work, after saving a backup in the same way. Every screen then shows its empty state, and the dashboard shows zeros.

`docs/STATUS.md` has the steps for setup and for going back to a backup.

## Design

### How it fits together

```
Browser (React)  →  Vite dev server, port 5173  →  /api  →  FastAPI, port 8000  →  data/accountable.db
```

- Both servers listen on this computer only. Vite passes `/api` to the backend, so the browser uses one address.
- **The backend owns the rules** in R19 to R23, deletion and the dashboard's figures. The frontend calculates only totals and expected revenue on the pipeline and a deal's page, so the board can change the moment a card is dropped. The deal form also shows what R19 to R23 will do before it's saved.
- Each change, with everything it causes, is one database transaction. A deal can't become Won without its stage entry.
- Changes are made one at a time, and the board saves its moves in the order they were made.
- After any change is saved, the frontend loads what's on screen again.

These environment variables change the defaults. The tests use them to keep away from real data.

| Variable | Sets | Default |
|---|---|---|
| `ACCOUNTABLE_PORT` | The address to open | 5173 |
| `ACCOUNTABLE_API_PORT` | The backend's port | 8000 |
| `ACCOUNTABLE_DB` | The database file. Backups go in a `backups` folder beside it | `data/accountable.db` |
| `ACCOUNTABLE_CACHE` | Where Vite keeps its cache | `node_modules/.vite` |

### Data model

All four tables have an `id`, which is never used again after a delete, and `created_at` and `updated_at` times. Times are stored in UTC and shown in local time. Close and follow-up dates are plain dates.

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
| `follow_up_date`, `done` | Only an activity with a follow-up date can be done |

- Late, overdue and expected revenue are calculated when needed and never stored.
- The database checks the allowed stages, statuses and types, the ranges for value and probability, and that an activity has exactly one parent.
- SQLite doesn't enforce links between tables unless told to with raw SQL, which the stack rules out. The backend therefore checks that linked records exist, and unlinks or deletes them itself inside the transaction.
- The tables are created when the database is new. There are no migrations yet: the first change to the tables should bring in Alembic, so existing data survives.

### API

JSON under `/api`. FastAPI publishes the full description at `/docs` on port 8000, and `npm run types` generates the frontend's types from it.

| Endpoint | Purpose |
|---|---|
| `GET, POST /organizations`, `/contacts`, `/deals` | List all, or add one. Lists include linked names and counts |
| `GET, PATCH, DELETE /organizations/{id}` and the same for contacts and deals | One record. `GET` includes linked records and the numbers the delete message needs |
| `POST /deals/{id}/move` | `stage` and `before_deal_id` (empty for the end of the column). Returns the updated deal |
| `GET /contacts/{id}/timeline`, `GET /deals/{id}/timeline` | Timeline, newest first |
| `POST /activities`, `PATCH, DELETE /activities/{id}` | Log, edit, mark done or delete. Refused for stage changes |
| `GET /dashboard` | Every figure and list on the dashboard |
| `GET /health` | Answers when the backend is ready. The start script waits for it |

- Search, sorting and the status filter happen in the browser, which is quick at this size.
- `PATCH` changes only the fields it's sent, and an empty value clears a field.
- If `PATCH` sends a new stage with a probability or close date, those are used instead of the automatic ones, within R20 and R21.
- Errors are `404` for an unknown record and `422` for invalid input, with a `message`, and `fields` with a plain message for each field that's wrong.
- Spaces around text are removed. The longest allowed are 200 characters for names and other short text, 500 for a website, 5,000 for an activity's description and 10,000 for notes. The highest value for a deal is $1 trillion.
- Moving a card renumbers the affected columns in the same transaction, so places never clash. A move before a card that has left the column is refused, and the board loads again.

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
| Loading and saving data | TanStack Query | Loads again what a change affects |
| Tables | TanStack Table | Search and sorting, with full control of the look |
| Drag and drop | `@hello-pangea/dnd` | Made for boards like this, and includes keyboard moves |
| Charts | Recharts | The line and bar charts. The stage blocks and funnel are plain HTML |
| Forms | React Hook Form | Field errors without custom code |
| Dialogs, popovers, messages | Radix UI | Handles keyboard and screen readers |
| Searchable pickers | `cmdk`, in a Radix popover | Radix UI has no searchable picker |
| Styling | Tailwind CSS | Brand colors defined once as theme values |
| Fonts | Fontsource | The brand's Google Fonts, bundled to work offline |
| Types for the API | `@hey-api/openapi-ts` | Keeps the frontend in step with the backend |

- One form for each kind of record, used for both adding and editing, in a panel that slides in from the right. A click beside the panel doesn't close it, so nothing typed is lost. Pickers for organizations and contacts can be searched by typing.
- When a card is dropped, the board and its totals change at once, then the move is saved. If that fails, the card goes back and a message says why.

### Look and feel

Light mode, designed for 1440 pixels wide and usable from 1280.

The look comes from mockup B, Color: `docs/mockups/mockup-b-color.html`, with screenshots of its dashboard and pipeline beside it. Where the mockup and this file differ, this file wins.

**Fonts**

- Instrument Sans for headings and text.
- JetBrains Mono for money, percentages, dates in tables and headline figures, so digits line up.
- Instrument Serif only for an accent: the title of a section's empty state.
- There's no logo, so the app shows the name "Accountable" in Instrument Sans.

**Colors**

| Use | Color |
|---|---|
| Page background, panels | `#F0F4F5`, white |
| Text | Midnight `#073B4C` |
| Quieter text | `#4A6B78` |
| Main buttons, revenue won | Sea Green `#06D6A0`, Midnight text |
| New, Qualified, Proposal | Sea Green `#06D6A0`, Marigold `#FFC145`, Coral `#F78C6B`, Midnight text |
| Negotiation | Darker Cerulean `#0F7799`, white text. Cerulean `#118AB2` in the funnel, which has no text on it |
| Won, Lost | Midnight with white text and a check, gray `#9FB3BB` with Midnight text |
| Late, overdue, delete, problems | Darker Raspberry `#C43A5B`, white text |
| Due today | Marigold `#FFC145`, Midnight text |
| Links to websites, emails and records | Darker Cerulean `#0F7799` |

- White on the brand's Cerulean and Raspberry is hard to read when small. Where a brand color is used for small text, or sits behind small white text, use its darker version. Each has at least 4.5 to 1 contrast on white and on the page background: Sea Green `#037C5D`, Marigold `#8A6825`, Coral `#A15B46`, Cerulean `#0F7799`, Raspberry `#C43A5B`.
- Raspberry is only for things that are late, overdue, being deleted or have gone wrong, so a stage never looks like a warning.
- Color is never the only signal. Stages, statuses and late deals always have a text label too.
- Contact statuses are quiet labels in neutral colors, so they aren't mistaken for stages.

**Layout**

- A white sidebar on the left with the name at the top. The current section is a Midnight block with white text. Each page has a large, bold title, with its main action at the top right.
- Solid brand color is kept for the pipeline's stages, the charts, buttons and labels. Everything else is a white panel or the page background.
- Panels are white and rounded with no outline, set apart by the background and a soft shadow. No borders on one edge of a panel, no line across the top of the page, and no gradient fills.
- **Dashboard**, from top to bottom:
  1. The title, with the follow-ups link beside it as a Raspberry and a Marigold label, so overdue work shows on the first screen. Then the four headline figures in large type, straight on the page background.
  2. The open pipeline as four solid blocks, one per stage, as wide as their share of the value. A block never gets too narrow for its text, however small its share. With no open value, the four are equal.
  3. Revenue won, wide, as a Midnight line over solid Sea Green, beside the funnel as five columns in their stage colors.
  4. Follow-ups, recent activity and deals won, side by side. The follow-ups heading gives the number open and overdue, and a partly visible last row shows that the list scrolls.
- **Record pages:** contact and deal pages have details and linked records on the left, and the "Log activity" form above the timeline on the right. An organization's page has its details and contacts on the left and its deals on the right.
- **Pipeline:** the six columns fill the width, and each scrolls by itself. A column is a light tint of its stage's color, under a solid block with its name, number of deals, total, expected revenue and Add button. Cards are white and lead with the deal's value.
- Motion is short and useful: a card lifting, a panel sliding in, charts drawing once. It's turned off for people who ask their computer to reduce motion.
- Each chart's figures are also there as a table for screen readers.

**Wording**

Plain business English with short labels and no exclamation marks: "Add deal", "Log activity", "Mark done", "Delete organization". Messages say what happened and what to do.

### Sample data

- 25 organizations across at least six industries, 60 contacts, 70 deals and 150 notes, calls and emails, as a business selling services such as consulting, design and training would have. Stage changes come on top.
- Names are made up, emails use `example.com` addresses, and phone numbers use the 555-01xx range.
- Dates are worked out from the day it's loaded, so there are always wins and losses across the last 12 months, deals closing in the months ahead, five late deals, and follow-ups that are overdue, due today and upcoming.
- It follows the same rules as real data: the main contact of a won deal is a customer, and stage histories match each deal's stage.
- It's the same every time apart from the dates, so tests can rely on it.

## How it's checked

`npm test` runs all of these, and `npm run check` runs them along with the code checks in `docs/TECH_STACK.md`. The tests use databases of their own, never the one in `data/`.

| Area | Requirements | Tests |
|---|---|---|
| Rules, records, deleting and dashboard figures | R3, R6, R11, R13, R14, R17 to R24, R28, R29, R32 to R41, R43 | `backend/tests/` |
| Sample data, seed and clear | R46, R47, R49 | `backend/tests/`, `e2e/reset.spec.ts` |
| Formatting, totals, tables, forms and screen states | R3 to R5, R7, R8, R25, R28, R30, R40 | `frontend/src/`, beside the code they test |
| Every section, used in Chrome | R1 to R4, R7 to R9, R12, R15 to R17, R22, R24, R26 to R36, R40 to R46 | `e2e/` |
| Speed with 500 contacts and 500 deals | R10 | `e2e/speed.spec.ts` |
| Nothing asks for the internet, and no errors in the browser's console | R48 | Every end-to-end test |

The look is checked by eye at 1440 and 1280 pixels wide, against the mockup and the brand.
