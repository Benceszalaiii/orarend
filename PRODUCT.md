# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Jedlik students looking up their own class timetable, without logging in.
`13C` — a dual-training (duális) class — is the public default for surfaces that
must show *some* class (embed, glance); `/orarend` itself no longer guesses: a
visitor with no remembered class gets the "Kié az órarend?" picker (JDLK-68).
The dual cycle logic is first-class, so at least part of the audience alternates between
school weeks and workplace weeks.

Two distinct situations, both confirmed by what the code already optimizes for:

- **Phone, between lessons.** One class column at full width, `viewport-fit=cover`,
  safe-area padding, a landscape-phone breakpoint at `max-height: 480px`, and a
  live "Most / Szünet / Mára vége" rail. The question in this scene is *where do I
  go next*, not *what is my week*.
- **Wall print.** `@page { size: A4 landscape }` with its own light palette and
  retained subject colors. The printed week is a second medium, not a fallback.

Teachers and parents are **not** confirmed as an audience; nothing in the code
targets them.

## Product Purpose

Show the Jedlikinfo timetable in a form the school's own portal does not: full
screen, no login, on a phone, with the group-split conflicts (csoportbontás)
resolved to the student's own subset. Success is that a student stops opening
the school portal.

## Positioning

Two mechanisms a generic timetable viewer could not truthfully copy:

1. **Group-split merging.** Jedlikinfo returns every parallel group's card for a
   class. `src/lib/timetable-merge.ts` clusters the overlapping identities, lets
   the student pick which one is theirs, and remembers it per class in
   localStorage. The grid then shows *their* timetable, not the class's.
2. **Dual-cycle translation.** `src/lib/dualis.ts` derives workplace-vs-school
   days from the API's own A/B week letter (B week Wed–Fri + A week Mon–Tue)
   rather than counting from a hardcoded start date, so a holiday shifting the
   cycle does not desynchronize the app. Each dual day can carry the student's own
   start and end time (default 08:00–15:00, `DUAL_DEFAULT_TIME`); the grid's
   dual card, `/ma`, the calendar feed, push reminders and the Wrapped's
   year-time all read it from the same place (`dualTimeFor`).

## Operating Context

- Data comes from the Jedlikinfo API (`jedlikinfo.jedlik.eu/api/api`), proxied by
  a Next.js rewrite at `/api/jedlik/*`. The app produces no timetable data of its
  own.
- School bell schedule: periods 0–9, 07:10 to 15:55, 45-minute lessons.
- The school day is punctuated by 10-minute breaks — the realistic window in
  which the app is opened at all.
- Printing the week and putting it on a wall is a real, supported ritual.

## Capabilities and Constraints

- **Terminál** (`/terminal`) is the same live class/teacher board as the first
  visit to `/orarend` (one board, one look, two places), and nothing else. The
  old scrolling landing walkthrough was removed (2026-12-08).

- **No auth, no accounts.** Deployed on Vercel. All user-facing state is
  localStorage: selected class (`orarend:class:v1`), merge preferences
  (`orarend:merge-prefs:v1`), the week grid's zoom (`orarend:zoom:v1`, a
  ratio to the base scale; device-bound on purpose, never synced with the
  account), and the local-only daily marker that keeps the usage counter from
  double-counting one device (`orarend:usage:v1`).
- **The week grid's time axis zooms (JDLK-72).** Pinch on touch, pinch on a
  trackpad or Ctrl + wheel, and `+` / `-` / `0` on the keyboard stretch the
  day like a map, anchored on the minute under the fingers. The cards reveal
  more as they grow (full subject and teacher names, group, duration, labelled
  breaks), continuously during the gesture and snapped to whole tiers at rest.
  The pinch replaces the browser's page zoom on the grid only; the header and
  the rest of the page keep native zoom. Never in print or `/embed`.
- **One server-side endpoint, and only one.** `/api/hasznalat` counts how many
  devices opened each class's timetable per day (Upstash Redis). It stores the
  class name and nothing else — no device id, no IP, no precise timestamp — so
  it cannot describe an individual student. Reading the aggregate needs the
  `STATS_KEY` header; without it the endpoint answers 404. If Redis is absent
  the app behaves exactly as before, it just does not count.
- **Static first, for cost and speed (JDLK-77).** Public pages are prerendered
  and served from the CDN; the root layout never reads headers, cookies or the
  session. Personal state (signed-in status, the account's theme) is resolved
  in the browser, and a device that never signed in sends no auth request at
  all. Vercel Hobby's function-invocation and CDN-request limits are a hard
  ceiling (screen sharing was locked after it ate them), so every new
  per-page-view or polling server call needs a reason and a cache.
- **Language is Hungarian**, throughout UI and source comments. Not localized.
- **Dark only.** `colorScheme: "dark"` is set inline on `<html>`; the light
  palette exists solely for print.
- **The API has no substitution feed.** `timetable/substitutions` returns 404.
  The card payload does carry a `movedCard: boolean` and a `type` field that the
  current parser drops — these are the only first-party change signals available.
- Available endpoints confirmed working: `GET timetable/classes`,
  `GET timetable/teachers`, `POST timetable/cards`.
- Every external failure is already named rather than generalized:
  `TimetableErrorKind` distinguishes offline / network / timeout / server /
  request / payload / no-class / unknown-class, and each message says whose
  fault it is and whether waiting helps. This is a product commitment, not an
  implementation detail.

## Brand Commitments

- Name: **Jedlik Info** (since 2026-10-04; previously Órarend). It is **not**
  the school's own JedlikInfó portal (`jedlikinfo.jedlik.eu`), which is the data
  source and the school login. Every surface that could be mistaken for the
  school keeps saying so: the footer, the privacy page, the README and the
  share image all state "nem hivatalos, magánjellegű projekt".
- Mark: the lowercase **"ji"**, flat stems and round dots. The letters wear the
  crest blue, the dot of the i the crest red. Red keeps its one meaning from the
  app: *now*. The pun is deliberate: a *pont* is a dot, *pontos* is on time.
- Loading is the mark (JDLK-61, `src/components/ui/ji-loader.tsx`): every
  full-page loader writes the ji, then the two dots hop tik-tak and the red
  dot lands on every whole second of the device clock. When the data arrives,
  the red dot flies to the page's own red "now" marker (`data-now-dot`) and
  the lessons settle in outward from it (`data-reveal`). In-button spinners
  (`Spinner`) are the same two dots at icon size. No other loader styles.
- Walrus variant (JDLK-32, not yet the default icon): a flat, geometric mark
  in the language of Vercel, Linear, MongoDB and Postgres, not an
  illustration. One solid walrus-head silhouette in crest blue; the dots are
  the eyes, the j stem and hook and the i stem are the tusks (60 units longer
  than the plain ji, so the i is not a stub under the head). Two wide mustache
  lobes with three whisker dots each make it a walrus rather than a mushroom.
  The app icon is a near-black tile with a white ji; the one-colour mark cuts
  the eyes out of the head and separates the tusks with a gap. No red: a
  single red eye read as an injury. Whisker dots drop out below ~48 px.
  Files: `public/brand/jedlik-info-walrus{,-dark,-icon}.svg`.
- Colours come from the school's 2020 crest on jedlik.eu: blue `#2D57A4` (now
  `--primary`; a lighter `#5784D6` with dark text in dark mode) and red
  `#E61B20` (≈ the existing `--brand`, `#E41B1F`). The mark borrows the crest's
  colours only, never its shield or pictures: an unofficial app must not look
  like a mark issued by the school.
- One geometry source, `src/lib/brand-mark.ts`; every icon is regenerated from
  it with `bun run brand:icons`.
- Existing routes: `/` (not a page: redirects to the last view, else to
  `/orarend`, JDLK-68), `/terminal` (the live class/teacher board, nothing else; `/home` redirects here), `/orarend` (week grid,
  default; a server-rendered class/teacher picker on first visit), `/ma` (today's view),
  `/utemterv` (JDLK-56: the school year, Apple-Calendar style — twelve
  month grids that zoom into a month view with vertical scrolling that snaps
  to a full month; breaks as continuous bands in season colours with animated weather (leaves, snow, sun), school
  days per week, every day's events; no hover-driven changes;
  client-rendered only),
  `/testreszabas` (optional timetable customization from the class menu or
  Wrapped. Group shortcuts preserve existing selections. Language and maths
  stay independent of vocational groups. Students can change individual
  answers, set dual days and adjust appearance),
  `/wrapped` (JDLK-8: Jedlik Wrapped, the school year so far as a story of
  full-bleed liquid-ink slides (a WebGL shader; each slide's four-colour ink
  bleeds outward from the tap point, flat colour where WebGL is missing), ending in a share image rendered on the device with class and teacher omitted by default, **locked until the
  current week has no undecided lesson group split**, excluding one-off
  events and dual days. The numbers are the student's own: a per-class static year
  file (precomputed once, served from `/wrapped-data/<class>.json`, committed under `public/wrapped-data/`) is
  resolved in the browser with the student's group-split decisions and dual
  days, counting only days that have happened; no sample data on the real path),
  `/adatvedelem` (privacy), `/statisztika` (redirects to the operator-only report at
  `/admin/statisztika`, noindex), `/embed` (the week grid for other sites' iframes,
  chrome-less, noindex), `/docs` (how to embed it; deliberately unlinked
  from the app, noindex) and `/glance?osztaly=13C` (JDLK-53: the `/orarend` phone view for today
  only, as a single self-contained HTML response for Siri shortcuts and quick
  webviews; no picker, no day strip, no account, noindex, LCP target under
  1 s. Group splits are still decided there, in the same localStorage key as
  the grid).
- Embedding (JDLK-41): other sites may frame `/embed` and overlay their own
  lesson changes (cancelled / changed / added). Those are **display only**,
  always visibly marked on the card so nobody mistakes them for Jedlikinfo
  data, never sent to our server, and the embed stores nothing on the
  visitor's device. Hosts may also repaint the grid in their own colors
  (JDLK-50: surface tokens, subject palette, radius) — strictly validated
  color values only; the "changed/cancelled/added" markings and the Jedlik
  Info mark stay visible under any theme.
- The subject-color system is **data, not decoration**: a hash of the subject
  seeds one of 12 accent hues (`src/lib/accent.ts`), and print explicitly
  re-requests those backgrounds because the color identifies the subject.
- Voice: direct, second-person Hungarian, no hedging, no apology. Error copy
  tells the student who broke it and whether to wait.

## Evidence on Hand

- Live Jedlikinfo API, verified reachable during this session.
- Real bell schedule and real class list (09A … 13C and more) from the API.
- **Brand sources.** The school crest (jedlik.eu, 2020 version) and the Győri
  SZC logo were reviewed on 2026-10-04; only the crest's two colours are used.
  The icon set and manifest are generated from `src/lib/brand-mark.ts`.
- `@vercel/analytics` is installed, but the account is on the Hobby plan, where
  **custom events are not available** (Vercel's plan table lists them as Pro+).
  Per-class usage is therefore measured by the app's own `/api/hasznalat`
  counter, not by Vercel. Hobby also caps Web Analytics at 50,000 events/month
  with a 1-month reporting window.
- The usage counter is new; it has collected no meaningful data yet. No
  user-research findings, no testimonials. Do not invent adoption numbers.

## Product Principles

1. **Name the failure, and whose it is.** The app is a window onto someone
   else's data; when that data is broken, say so precisely instead of showing an
   empty grid.
2. **Color carries meaning.** Accent hues identify subjects; they survive into
   print because they are information.
3. **The phone question is "where now", the desktop question is "what week".**
   The same data, two genuinely different jobs.
4. **Client-only is a feature.** No login, no account, no per-user server-held
   data — which also means every capability must be derivable on-device. The
   class and Wrapped usage counters store only aggregate counts. Wrapped
   estimates visitors and viewers per school year using browser-local flags.
   Both guests and signed-in students count without sending identifiers.
5. **Legibility outranks fitting.** The grid refuses to shrink below a scale
   where the subject name survives; it scrolls instead. Zooming out obeys the
   same floor (0.78 px/min, a 45-minute lesson still shows subject and start).

## Accessibility & Inclusion

- `prefers-reduced-motion` is honored for the drain bar, all view
  transitions and the loaders (the mark stands still, only the red dot
  fades in and out; no hand-off flight). The grid zoom still follows the
  fingers (direct manipulation), but settles instantly: no spring, no tier
  fades.
- The grid zoom has a visible way back ("Egész nap" pill) and keyboard keys
  listed in the Infó popover; the pinch gesture is named there too. Zooming
  enlarges the card type (13 → 17 px subject), so it partly stands in for the
  page zoom it replaces on the grid.
- Loaders announce themselves in Hungarian (`<output>`, "Betöltés" or the
  place's own name), not the English "Loading".
- Touch targets are gated on `(pointer: coarse)`, not viewport width.
- Live regions and `sr-only` labels are used in the now rail; the countdown has
  a text equivalent.
