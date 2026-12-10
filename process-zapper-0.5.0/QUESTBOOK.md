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
- Keep Logs Yes/No switch (`#03045E` / `#ACACAC`) beside a dark-red Purge logs
  button (`#780606`) under the stats line.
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