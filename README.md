# Level Up — Phase 1 (UI only)

Mobile-first goal tracker. This build is **UI only**: no backend, no database, no auth, no
persistence, no network calls, no service worker. Everything comes from a seeded in-memory mock
store and **state resets on refresh** — that is intended.

Design at 390px. Above 768px the phone layout is centered in a 480px column and the bottom nav
becomes a left rail.

Five tabs: **Today · Goals · Stats · Budget · You**. There is no centre FAB — it only stays centred
with four tabs, so creating a goal moved to a + in the Today and Goals headers.

## Run it

```bash
npm install && npm run dev
```

Opens at `/`. Onboarding is at `/welcome` — it is not forced, so refreshes land you on Today.

## Dev states

Five states are hard to reach by clicking. Two ways in:

- **Long-press the streak pill** on Today (or right-click it) to open the state picker.
- **`?state=` on any route** — e.g. `/stats?state=offline`. The param is consumed and stripped.

| `?state=` | What it shows |
|---|---|
| `normal` | Default — 4 of 6 done, Emergency fund behind pace |
| `cleared` | Every task done: inverted streak pill, "Day cleared" header, Moved today |
| `empty` | No goals at all — first-run empty states on Today, Goals and Stats |
| `offline` | Sync card reading "Offline. Your work is saved here." |
| `behind` | Pending sync (3 queued) plus the red Behind-pace chip |

## Where things live

```
src/
  lib/tracks.ts      the six default tracks (base / tint / text / icon)
  lib/date.ts        local-calendar-day helpers, schedule and time formatting
  lib/prng.ts        hash + mulberry32 — deterministic, no reshuffling on re-render
  lib/derive.ts      every number on screen: progress, streaks, pace, consistency, insight text
  mock/seed.ts       goals, tasks, a year of entries, weight/fund/book measurements
  mock/quotes.json   14 verified quotes, each with a real published source
  store/useStore.ts  Zustand store + mutations + dev states
  components/        the shared kit
  screens/           one file per route
```

**The mock is generated relative to today's real date**, so the app is always lived-in — a 12-day
perfect run behind you, one bad week about five months back, and the finished goals landing on
Jun 4 and Mar 22. Seeded per `(task, date)`, so it is identical on every render and every reload.

Nothing on screen is a stored number. Streaks, percentages, pace, consistency and every insight
string are computed from the entry log by `lib/derive.ts` — the same shape the append-only Postgres
log will have in phase 3.

## Budget

The Money tab derives from the same append-only shape as the goals side: income sources, expenses
(`fixed` / `variable` / `saving`) and a payment log. Nothing is stored as a total.

- **Header** is a green gradient rather than flat Wealth green, so a root money screen never reads
  as the Emergency fund goal-detail screen, which is already flat `#10B981`.
- **Hero** is what is left in the variable envelopes — the number you can actually act on. Fixed
  bills and savings are committed, so they are reported separately.
- **When it hits** scales each day's dot by the amount leaving that day, so bill clustering is
  visible at a glance. A ring means unpaid.
- **Envelopes** are tappable and open the same number pad the weight log uses.
- The month stepper walks back through three months of generated history. June ran over.
- `Emergency fund` is a saving line wired to the `g-fund` Wealth goal, and links to it.

**Entering your own budget.** Every section has a dashed add button, and existing lines are
editable: the coloured tile on a bill settles it, the row body opens the editor; on an envelope
the row logs a spend (the frequent action) and the pencil edits the envelope. One editor handles
Bill / Envelope / Saving — the form adapts (no due day for envelopes, autopay only for bills, a
"feeds a goal" picker only for savings). Removing a line takes its payment history with it and
asks once first.

These setup forms use ordinary text inputs and the OS keyboard. The custom-keypad rule is about
the *daily* interaction — logging a spend or a weight — where the OS keyboard is the wrong shape
for a one-tap job. Naming a bill means you are already typing, so a form is right here.

Over-budget uses the danger red. That is an extension of the behind-pace semantic — "you are off
track" — not a second meaning for red.

## PDF reports

The document icon in the Money header. Week / Month / Quarter / Year / Custom, with a live preview
of the range before you commit.

- Generated entirely client-side with jsPDF, **dynamically imported** so the 400KB library only
  loads when someone asks for a report. Nothing is uploaded.
- Delivery uses the Web Share API when the browser can share files — that is the iOS path to
  "Save to Files". Everything else falls back to a normal `<a download>`.
- Multi-month ranges count income and bills by *occurrence* (does the due date fall in range) and
  prorate envelopes by the share of each month covered, so a one-week report is not compared
  against a whole month's budget.
- The PDF uses Helvetica, not Space Grotesk and Inter — embedding the brand faces means shipping
  subsetted TTFs, which was not worth ~300KB for a review build.

## Deleting a goal

Overflow menu on a goal detail screen. Two stages, deliberately slow:

1. **Before you delete** — quotes the `why` they wrote on day one (this is what that field is for),
   shows days cleared, best run and progress, then offers Keep going / Give it 30 more days /
   Close it out and keep the record *before* it offers deletion.
2. **Confirm** — states exactly what is being erased (entries, measurements, tasks, days) and needs
   a 1.6s press-and-hold. A tap does nothing; on a phone a tap is not a decision.

`Close it out` sets status to `closed` and keeps the whole record. Delete cascades to the goal's
tasks, entries and measurements. PHASE 3 replaces the cascade with a `deleted_at` tombstone so the
delete propagates instead of being resurrected by a stale copy on another device.

## Judgement calls worth reviewing

Three places where I did something other than the literal spec, each for a reason:

1. **Five active goals, not three.** The six required Today tasks need parent goals, and the goal
   detail screen has four chart types to show. Three active goals could not cover both. The five
   are Lose 10 lbs (numeric), Meditate every morning (habit), Emergency fund (numeric, behind),
   Practice guitar 40 hours (duration) and Finish Deep Work (checklist). Finished and closed counts
   are 2 and 1 as specified.

2. **The displayed numbers are derived, not the spec's example numbers.** Consistency reads 71%,
   not 84%; the streak reads 13, not 12. These fall out of the generated history rather than being
   written into the copy, so they stay self-consistent when you tick things. Track balance still
   makes the screen's argument: Mind 98% against Wealth 39%.

3. **Insight strings are computed, not mock strings.** The spec said to take them from mock data.
   Computing them locally is the same arithmetic the architecture doc calls for as the permanent
   offline/insights-off fallback, and it cannot drift from the data. Every one is marked
   `// PHASE 5:` where the AI read replaces it.

Also: "Behind pace" fires when a goal is off by more than a tenth of its whole span, so only
Emergency fund earns it. A tighter threshold made Lose 10 lbs red too, which would have put two
reds on the Goals screen and diluted the one place red is allowed.

## Everything is wired

There are no dead controls left. Every button, row and chip either does something or was removed.

**You can now enter or change:**

| Where | What |
|---|---|
| Goal detail → overflow | Edit the goal: title, why, track, window, target |
| Goal detail → Tasks | Add, edit and remove daily tasks (title, days, time, tick vs number) |
| Goal detail → Steps | Add and remove checklist steps inline |
| Wizard step 2 | `Custom` unit reveals a text field (pages, miles, anything) |
| Wizard step 3 | `Custom` window opens a day stepper; tasks are removable; each task gets a Morning / Afternoon / Evening / Any time picker plus an exact am-pm time |
| Onboarding / wizard / You | `Your own`, `+ New` and `Manage tracks` all create real custom tracks |
| You → Appearance, Units, Quiet hours | Real pickers, one shared `OptionSheet` behind all three |
| You → Export your data | Downloads a JSON file |
| You → Sign out | Resets to first-run and returns to onboarding |
| Budget | Add, edit and remove bills, spending limits and income |

**Removed rather than built:** the sort icon on Goals — the status control and track chips
already organise that list, so a third mechanism was clutter.

## Wizard wording

Step 2's habit and duration cards used to read "Target count 30 · sessions in 30 days" — a forward
reference to a window you have not chosen yet, on a screen where it is not editable. They now ask
one plain question with one number:

- **I show up** → "How many days, in total" · *You pick how long you have on the next step.*
- **Hours add up** → "How many hours, in total" · same hint
- **Steps get done** → numbered, removable rows · *Done when every step is ticked.*

`A number moves` is untouched.

Step 2 also **gates on being filled in**. It previously let you through with nothing entered, so
you could create a numeric goal reading `0 lbs · 0 saved · 0 to go`. The blocked reason is shown
rather than left to guess.

Task cards drag **from the grip handle only** (`dragListener={false}` + `dragControls`). With the
whole card draggable, a swipe on a phone reordered the list instead of scrolling the page, which
stranded you above the footer button once the list got long.

Step 3's window offers three shapes: presets (`14d 30d 90d`), **Days** (a stepper) and **Dates**
(explicit start and end). In Dates mode the dates are the source of truth and the day count
follows them, so a goal no longer has to start today.

Step 3 now names the goal you are planning for — *What will you do daily to reach "Meditate every
day"?* — and caps a goal at **five tasks**, with the reason given rather than the button just
vanishing.

## Progress charts

The range pills used to read `30d / 90d / All` and only affected the numeric line chart — a habit
calendar always drew its whole window, so a 90-day goal rendered thirteen rows of dashed boxes.

They are now **Week / Month / Custom**, defaulting to Week, and they drive every chart type by
handing each one an explicit `{ from, to }` span.

The habit calendar was rebuilt:

- **Every day of a week is drawn.** Days outside the goal's window used to render as invisible
  cells, so a goal starting on a Monday showed a gap where Sunday should be, and a new goal's
  Month view was three blank rows. Those days are now shown, dimmed, so a week always reads as a
  whole week — and weeks that fall *entirely* outside the goal are dropped rather than left empty.
- Week is one Sunday-aligned row; Month is four; Custom takes two date pickers and defaults to the
  whole window. Past six rows the cells go compact and drop their numbers, so even a 90-day custom
  range stays one tidy block.
- **Rest days are no longer drawn as misses.** A day with nothing scheduled had been counted as a
  miss, which made every Mon/Wed/Fri goal look four-sevenths failed. It has its own quiet state
  and its own legend entry.

The daily quote card is removed from Today. The quote data and the deterministic per-day picker
are still in the store, so putting it back is a one-line change.

## Task editor wording

"Tick" and "Number" were the data model (`kind: 'tick' | 'log'`) showing through the UI. They are
now **Tick it off** and **Log a number**, with a line under the pair explaining what each means:

- *Tap once a day and it is done. Good for meditate, gym, no drinking.*
- *Opens the keypad so you can enter a value — a weight, an amount, pages read.*

The raw `--:--` time field went too. The editor now uses the same Morning / Afternoon / Evening /
Any time chips as the wizard, so setting a time works identically in both places.

## What got simplified

- **Budget lost a whole section.** "Coming up" was just the unpaid rows from "Fixed and saving"
  shown twice. Now there is one **Bills and saving** list sorted unpaid-first, where each row
  carries its own urgency ("Due in 2 days", "25th · late") in the category colour. Seven sections
  became six, and nothing is duplicated.
- **"Envelopes" became "Spending limits"** everywhere, including the generated read and the PDF.
  It was the only borrowed jargon on a screen where everything else is plain English.
- **One `OptionSheet`** replaced what would have been three separate pickers.
- **Settings rows** now say what they do — `Export your data` has "Downloads a JSON file" under it
  rather than a bare chevron.

Destructive actions are consistently two-step: an arming tap, then a confirm. Deleting a goal is
the heaviest (a reflection screen, then a 1.6s press-and-hold); removing a task, a budget line or
a track is a single confirm.

## Not built, deliberately

No Supabase, no fetch, no localStorage or IndexedDB, no service worker or install prompt, no web
push. Everything that would need a server is marked with a `// PHASE 3:` or `// PHASE 5:` comment
at the point where it would plug in.

## Versions

The spec asked for React 18, React Router v6 and Recharts 2; `npm create vite` installs React 19,
Router 7 and Recharts 3. I kept the current versions — the APIs used here are identical and none
of it affects the design review. Tailwind is pinned to v3, since v4 drops the config file the
design tokens extend.
