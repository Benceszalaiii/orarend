---
version: 1
slug: "src-app-utemterv"
primary_target: "src/app/utemterv"
related_targets:
  - "src/lib/school-year.ts"
  - "src/components/chrome/places.ts"
---

Scope: new surface inside the established world (Standing Line chrome, crest
tokens, red = now). Visitor mode: Operate. Confirmed 2026-12-01 (JDLK-56).
Layout chosen by the user over week rows: **12 month grids**, Calendar-app
year view. Code-led, no concept round (precise request inside a settled world).

## Audience and job

A student asking "where is the next break, and how long is it". Secondary:
"what happens on day X", "how many school days does this week have".

## Direction contract

THESIS: the year as a calendar range selection. Breaks are continuous,
end-capped bands across day cells, not tinted squares; the refused default is
a list of dates or a grid of equally weighted coloured cells.

OWN-WORLD: house tokens only. Crest blue carries every free stretch (break
40 %, long weekend / single day 16 %), red is only today, amber dot is
shortened lessons, a 3 px dot is "has events". Week column: 5 muted, <5 blue.

STORY: the headline sentence answers the question ("Még 13 tanítási nap a
téli szünetig."), the ribbon shows proportions, the list names every break,
the grid locates them, the rail/sheet says what happens on a day.

FIRST VIEWPORT: desktop ≥1280: headline + year nav, ribbon, legend, 4×3
months filling the remaining height without scroll, 23rem rail (day panel,
week list, break list, footer). Phone: headline, ribbon, break list, one
month per row; tapping a day raises a non-modal bottom sheet.

FORM: month grids (user pick), signature interaction = hover-scrub over days
updates the rail live; hovering a break lights its band in grid and ribbon.
Motion: one ribbon clip-path wipe on load; sheet slide; reduced motion honored.

## Revision 2026-12-01 — Apple Calendar + seasons (overdrive)

User asked for bigger months, no hover-driven change, click to zoom "just
like the Apple Calendar", and overdriven autumn/winter/summer animations.
Chosen (structured question): weather inside the bands; zoom to month view.

- Year view: no rail, months full width, each month ONE button; break chips
  row + ribbon replace the rail list. Hover changes nothing.
- Month view: Apple month grid (number top-right, today red disc, events as
  dotted lines, all-day break bar), rail with day panel + breaks on desktop,
  day panel below the grid on phones, swipe/‹ ›/PageUp/PageDown/Esc.
- Zoom: View Transitions API, `yr-month` shared name, 0.56 s expo-out;
  month step = vertical slide. `?honap=` + pushState, browser Back zooms out.
- Seasons by break name: autumn amber→rust + tumbling leaves (rotateY
  flutter), winter ice + snow, summer gold + drifting sun glow, heat sheen,
  rising motes, spring static green. Transform/opacity only, container-query
  units, seeded positions, off under reduced motion. No radiating sun rays.

## Date emphasis

- Today is red, shortened schedules are amber, and long weekends and one-off
  days off are blue. The selected date is underlined in the month grid and
  week list. Event dots still show where there are notes.
- Seasonal breaks keep their continuous bands and weather effects.
