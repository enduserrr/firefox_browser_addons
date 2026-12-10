# QUESTBOOK — Process Zapper (built add-on)

Lineage:
- Original source: `~/git/waterfox` (WXT + TypeScript, v0.4.2).
- Original session: @session:default/20261030_062521_c48ced ("WATERFOX FIX").
- Source history: `~/git/waterfox/QUESTBOOK.md`.
- This directory is the built artifact. The 0.5.0 work below was done directly
  on the built files in `~/git/firefox_browser_addons`, not in the source tree.

## 2026-12-10 — Process Zapper 0.5.0 (NoSleepHermes)

ENTRY: rename Waterfox to Process Zapper; add Keep Logs, full-log purge, Yes Sleep
and No Sleep list management, and per-setting info tooltips.

STATUS: v0.5.0 complete. 24 unit tests pass; real Firefox 161 E2E passed with the
add-on active and zero errors; `web-ext lint` 0 errors; no-outbound audit PASS.
Feature work committed as `7bdc7d1` on `main`; not pushed.

Changes:
- Keep Logs Yes/No switch (`#2C2B3C` / `#ACACAC`) beside a dark-red Purge logs
  button (`#A71D31`) under the stats line.
- Purge clears logs, sleeping-site state, tabs-slept/RAM counters, and the
  blocked-host list view.
- Yes Sleep / No Sleep sections with Add this site (TLD), custom URL + button,
  expandable scrollable lists, per-entry remove, and remove all.
- Hover/focus `i` tooltips for both lists and all 12 settings (≤100 chars each).
- Existing engine, storage keys, DNR rules, and content scripts preserved.

Open:
- Port the 0.5.0 changes back to the WXT source in `~/git/waterfox` if
  source/build parity is wanted; the built artifact is currently ahead.
- User to try the build on their laptop (Firefox / LibreWolf).

## 2026-12-10 — sleep-list layout and palette (NoSleepHermes)

ENTRY: move "Add this site (TLD)" into the Yes Sleep and No Sleep title rows,
right-aligned; replace the dark-red, dark-blue, and light-blue backgrounds with
`#A71D31`, `#2C2B3C`, and `#1D839A`.

STATUS: done. Both buttons now sit in their section title rows, vertically
centered and right-aligned. Palette: purge `#A71D31`, dark blue/Keep Logs/
tooltips `#2C2B3C`, primary/accent `#1D839A`; primary text set to white for
contrast. 25 unit tests pass; Firefox 161 E2E passes (layout, computed colors,
behavior) with 0 failures. Committed as `59b5d48` on `main`; not pushed.

## 2026-12-10 — Hermes-style dark restyle (NoSleepHermes)

ENTRY: cosmetic restyle only. Keep Logs becomes an opt-in checkbox (default
off). Purge logs shrinks to a small ghost destructive button. All (i) glyphs
become white 𝓲. Repaint the popup with the Nous Research Hermes palette
(klein blue `#0000f2`, chartreuse `#f2f200`, paper `#f2f2f2`, cold-blue dark
surfaces from the nousresearch.com brand tokens) with Oswald/Mona Sans type
stacks; apply UX contrast and affordance basics. No layout restructure.

STATUS: done as v0.5.1 (directory renamed to match). Palette and type taken
from live nousresearch.com brand CSS vars (klein `#0000f2`, accent `#f2f200`,
paper `#f2f2f2`, grey `#616191`, dark surfaces = klein mixed into black:
bg `#000030`, card `#000049`, blue borders; muted fg `#9191a4` ≈ paper 60%
over surface for small-text contrast). Purge is now a small ghost button
(flex none, 11px, red border/ink, fills on hover). Opt-in default is a
behavior note, not just cosmetic: keepLogs now defaults to false; stored
settings are untouched. 25 unit tests + Firefox 161 E2E (55 checks, layout,
computed colors, checkbox persistence, glyph) all pass; web-ext lint 0 errors;
no-outbound audit PASS; screenshot pixel-verified (𝓲 renders, no tofu).