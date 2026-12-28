# Personal Fitness 2027 · Release verification

**Version 2.0.0** · [Change summary](CHANGELOG.md) · [Run these tests](README.md#tests)

## Scope

Compared the existing `fitness-2027/` application in [Pages commit 0ae1943](https://github.com/benedictcastro/benedictcastro.github.io/tree/0ae194363fdde7ca0053fe90442e718e0fe788fa/fitness-2027) with the rebuild. The release keeps the original URL, storage namespace, record identifiers, schema version, validation, units, training logic and workbook-derived schedule. The only change to `core.js` is the application version. The only change to `storage.js` is validation of an optional Boolean for reduced transparency.

The inspected app includes a body log, recovery, sleep, pain, energy, soreness and session notes. It has no independent nutrition, calorie, hydration or habit stores. Other site directories were excluded. No personal logs, backups or workbook were used as public test fixtures.

## Regression inventory and results

All listed automated suites passed on the final release tree. Browser suites used isolated profiles in both Chromium and Playwright WebKit on Linux. Data added, edited, deleted or restored for these tests was synthetic. An upgrade rehearsal cannot inspect a specific phone’s local database.

| Area | Evidence and result |
| --- | --- |
| Source plan | `source.py` compared the bundled JSON to the private source workbook, including daily matrix entries, exact targets, rest periods, notes, RIR and cardio. Matched 12 weeks, 84 dates, 431 exercise prescriptions, 37 variants, 46 lifting days, 14 cardio days, 24 rest days and 1,120 planned cardio minutes. |
| Rules and compatibility | All 10 Node test groups in `unit.mjs` passed with a DST-observing host time zone. Coverage includes dates, locks, snapshots, valid and invalid set data, timers, matched prior performance, progression gates, volume, PR exclusions, schema 1 import, malformed backups and contrast. |
| Calendar and editing | `planning.py` and `interaction.py` exercised day and date selection, phase overview, week navigation, tab scroll restoration, plan targets, routine creation and scheduling, repeated weeks, moving a day and creating and activating another program. |
| Live session | `browser.py`, `planning.py` and `layout.py` exercised empty and planned starts, custom and replaced exercises, add/remove set, inline kg and reps, invalid entries, previous results, rest controls and expiry, reload recovery, cardio timer and decimal minutes, full and partial finish. |
| History and analytics | Edited and deleted a saved workout, verified calculated volume changing from 440 to 490 kg·reps, tested search, adherence, a custom interval, measurements, keyboard and touch chart selection and the data table. `populated.py` tested 96 temporary sessions, personal-record badges, a missing week, a 20-row history page and the 80-observation plot limit. |
| Backup and failure handling | `browser.py` compared all stores after a JSON round trip with a draft and saved history. Unsupported versions and invalid files were rejected. `upgrade.py` preserved a schema 1 edit, rolled back an injected restore failure and credited a full scheduled workout once. `startup.py` verified retry after a missing module and a blocked database. |
| Offline and concurrency | `resilience.py` returned HTTP 503 from the test origin after caching, verified offline use, held a staged update through reload, prevented a double finish, recovered a failed write and rejected a stale tab. `browser.py` also disabled Chromium networking and checked for requests outside the app. |
| Existing installation | `release.py` ran the actual previous app and the new build on one loopback origin. A draft survived a pending upgrade and reload. The old app finished a partial session before installation. All stores matched across the approved update, including the measurement and session. |
| Appearance and navigation | Verified system theme changes, explicit light and dark, saved appearance, reduced motion and opaque materials. Exercised dialog Tab containment, Escape, discard protection, keyboard input order, long names, HTML escaping and landscape at 844 × 390. |

## Accessibility and visual review

- `accessibility.py` checked 19 views and states in each engine, each theme and each width of 320, 375, 390, 393, 402, 414, 430 and 440 CSS pixels. All 608 combinations passed the automated overflow, edge and control-dimension checks. Calendar and segmented rows allow intentional horizontal scrolling. Checkbox hit areas use the containing label. Additional checks at 393 pixels with a 150% root font found no page-width overflow.
- Axe-core 4.10.3 in Chromium with WCAG A and AA tags through 2.2 reported zero violations in the 38 main scans and four additional populated history and progress scans. The matrix recorded no page errors or console errors. Automated scans cover a subset of WCAG.
- The palette tests check text and meaningful controls against base colors, gradient stops and glass composites over light and dark content. A separate Chromium probe sampled the shaded image beneath text ranges on six scheduled dates at 320, 393 and 430 pixels. The lowest measured ratio in these 18 samples was 5.11 to 1.
- Visual review used WebKit screenshots at 393 × 852 with a simulated training date. The separate gallery contains 38 baseline PNGs and 68 rebuilt PNGs, including both themes, workout states, empty and populated views. The screenshots use temporary data and stay outside the production app.
- Issues corrected during QA included small segment targets, the selected-date animation briefly shrinking its hit area, sheet transparency during entry and cramped controls at narrow widths. Browser test timeouts were increased for concurrent WebKit runs. All final suites passed.

## Physical iPhone checks still needed

These results come from browser automation. They do not establish full WCAG conformance or certify native iOS behavior.

1. On an iPhone, check Safari and the Home Screen app separately, including installation, icon cropping, safe areas, the home indicator, rotated layout and changing browser toolbars.
2. With the iOS keyboard open, edit the lowest set, decimal weight, notes and a date. Check focus after dismissal and repeated one-handed use.
3. Use VoiceOver to traverse date states, set controls, sheets, errors, timers and the chart table. Check large Dynamic Type, page zoom, Reduce Transparency and Reduce Motion on the device.
4. After making a backup, check a lock and unlock cycle during rest, relaunch in airplane mode and confirm the Files export and restore experience in an isolated test installation. iOS may suspend sound and background execution.
5. Monitor scrolling and battery use through a full session on the intended phone. No device-specific frame rate or battery measurements were made.
