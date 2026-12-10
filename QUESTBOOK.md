# QUESTBOOK — firefox_browser_addons

Built Firefox add-ons, kept together because each is small and they share one repo.

Extension logs:
- [Process Zapper](process-zapper-0.5.1/QUESTBOOK.md)
- [Dusk](dusk-1.3.0-firefox/QUESTBOOK.md)

Original development sessions are referenced, not imported: they ran in different
working directories (`~/git/waterfox` and `~/git/dusk`), so adding them as live
sessions here would mix contexts.

## 2026-12-10 — repo organization (NoSleepHermes)

ENTRY: retroactively add QUESTBOOK lineage/logs for both built extensions, rename
`waterfox-0.4.2-firefox` to `process-zapper-0.5.0`, and record the original
session references.

STATUS: done. Rename and logs committed on `main`; not pushed.

## 2026-12-10 — history sanitize (NoSleepHermes)

ENTRY: this repo is public, so make git history carry no personal identity.

STATUS: done. Every commit was rewritten to the account noreply identity with
UTC timestamps and the history force-pushed; stale hash references were
replaced with version references beforehand.