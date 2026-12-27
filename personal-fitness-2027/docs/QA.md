# QA report · mobile interface 1.1 RC2

## Verified

Executed on Linux with Node 24.22.3 and Playwright Python controlling Chromium 156.0.8078.79. The Browser plugin's required runtime was unavailable. These are isolated browser tests with synthetic data. No real health information was used. All five browser scripts and the eight domain suites passed. The scripts use an ephemeral browser profile per run.

| Scope | Evidence |
| --- | --- |
| Domain tests | Adult metabolic equation, macro energy, serving and centavo arithmetic, missing nutrient propagation, grocery aggregation, Manila boundary, leap day, overnight sleep, countdown pause and elapsed deadlines, latest same-day weight, trailing coverage, template validity, clearance limits and expiry, unknown IDs, unsafe ranges, injection attempts, immutable slot precedence, empty adherence denominator, two-day progression, missing RIR and sleep holds, pain/form/failure/warm-up suppression, PRs, CSV formula escaping, incompatible backup and 10k-row arithmetic |
| Setup and navigation | Fresh onboarding, home starter, primary tab changes and width checks at 320, 375, 390, 393, 430 and 480 px. Light welcome/dashboard and dark dashboard inspected. Profile goal and protein revision, form entry and native modal interactions |
| Training | Ad-hoc workout, explicit five-question safety check, completed set, reload and resume, finish summary and record, plan creation and activation, independent revision, history after switch, restricted imported push-up draft, clearance entry, unclassified custom movement, positive pain gate and trial creation |
| Tracking | 1.5 servings, water, sleep, recovery, custom food and recipe, meal planning, grocery estimate and purchase, interval start and stop, habit entry, measurement, weekly and monthly saved reports, default ChatGPT preview excludes fixture name |
| Data | Local image upload and JPEG processing, JSON export with photo, validation and replacement, photo visible after offline reload, restored permission disabled. Rejected duplicate water ID, future schema, orphan set, injected HTML, negative performance and non-image data URL before replacement |
| Lifecycle | Temporary project subpath origin, cache installation, future switch and cancellation, rollback of a throwing transaction callback, session pause/resume, rest extension/pause/offline reload/resume/skip, in-progress snapshot across plan change, stale second writer rejected, offline logging, controlled worker update and persisted session/sets. No unexpected page requests observed on lifecycle flow |
| Mobile redesign | Weighted inline sets, empty load rejection, comparable prior rows, remove/undo, session banner, favorite foods, meal assignment, unknown nutrient handling, chart selection, scroll restoration, history back, calendar, symptom hold, reduced motion, sampled control dimensions and horizontal overflow at six portrait widths and 844 × 390 |
| Update from 1.0 RC1 | Installed the original static release with a synthetic session in a temporary subpath. Updated in place, checked the original version, water entry, active workout, recorded set, dark preference and paused rest, then reopened offline. |

Two issues found in the new design were corrected before publishing. Explicit set positions now preserve prior performance order when timestamps coincide. The smallest progress chart controls now span 44 CSS pixels. A stylesheet cleanup also displaced icons and could intercept Finish. The regression was fixed and both browser flows passed again.

During earlier testing, an empty optional prescription note initially blocked quick workouts. The validator now accepts null optional notes. A success message intercepted taps in the report flow. The overlay now ignores pointer events. Both flows were rerun. No known unresolved critical defect was observed in the tested paths. This is not an independent security or medical audit.

## Performance sample

Two warm offline 375 × 812 runs with 10,000 food entries, 10,000 sets and 1,000 workouts took 736 and 1,649 ms to visible navigation. A coarse Chromium heap sample was 19 MB. Synchronous handler measurements ranged from 16 to 200 ms under concurrent development workloads. Some samples exceeded 50 ms, especially chart and monthly report processing. The tests validate functional navigation with a large synthetic history. They do not establish consistently smooth iPhone frame rates. Painting, device thermal behavior, large photo libraries, background suspension and storage pressure need separate measurement.

## Reproduction

From the extracted root run `node tests/domain.test.js`. For browser tests, use a development machine with Python, Playwright and Chromium. Set CHROME to the binary path if it differs from /usr/bin/chromium. Serve the project at http://localhost:3000/ with `python3 -m http.server 3000 --bind 127.0.0.1`. Run each script separately from another terminal.

- `python3 tests/mobile.py`
- `python3 tests/interaction.py`
- `OLD_APP=/path/to/extracted-1.0 python3 tests/upgrade.py` uses a temporary copy of the previous static release.
- `python3 tests/lifecycle.py` starts its own temporary subpath server and updates only a disposable copy.
- `python3 tests/performance.py`

Use a controlled local server only. Scripts can replace the database of their isolated test origin and launch Chromium without the browser sandbox in this environment. No test scripts run when visiting the app.

## Unverified before release

1. Run [installation checks](IPHONE.md) on a physical iPhone in both Safari and standalone mode. Inspect notch, home indicator, keyboard focus, zoom, landscape fallback, dark/light changes, contrast, VoiceOver focus and reduced motion. Verify every tap target with Accessibility Inspector.
2. Confirm photo capture, HEIC decoding where supported, comparison and deletion, Files downloads, private profile exchange, clipboard, share sheet, iOS storage behavior, permissions, device reboot and app termination with an active workout.
3. Test service worker updates on the deployed HTTPS hostname, prolonged offline use, quota denial, low-memory restore and recovery from browser storage eviction using a separately stored backup.
4. Additional manual regression is needed for every individual builder branch, schedule exception, exercise substitution, archived or restored revision, all imported adjustment decisions, all report privacy combinations, long-running experiments, timer background suspension and accessibility across every sheet. Automated sampling does not certify all combinations. Review [limitations](LIMITATIONS.md).
