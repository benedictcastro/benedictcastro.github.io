# QA report · release candidate 1

## Verified

Executed on Linux with Node 24.22.3 and Playwright Python controlling Chromium 156.0.8078.79. The Browser plugin's required runtime was unavailable. These are isolated browser tests with synthetic data. No real health information was used. All three browser scripts and the eight domain suites passed. The scripts use an ephemeral browser profile per run.

| Scope | Evidence |
| --- | --- |
| Domain tests | Adult metabolic equation, macro energy, serving and centavo arithmetic, missing nutrient propagation, grocery aggregation, Manila boundary, leap day, overnight sleep, countdown pause and elapsed deadlines, latest same-day weight, trailing coverage, template validity, clearance limits and expiry, unknown IDs, unsafe ranges, injection attempts, immutable slot precedence, empty adherence denominator, two-day progression, missing RIR and sleep holds, pain/form/failure/warm-up suppression, PRs, CSV formula escaping, incompatible backup and 10k-row arithmetic |
| Setup and navigation | Fresh onboarding, home starter, primary tab changes and width checks at 320, 375, 390, 430 and 480 px. Light welcome/dashboard and dark dashboard inspected. Profile goal and protein revision, form entry and native modal interactions |
| Training | Ad-hoc workout, explicit five-question safety check, completed set, reload and resume, finish summary and record, plan creation and activation, independent revision, history after switch, restricted imported push-up draft, clearance entry, unclassified custom movement, positive pain gate and trial creation |
| Tracking | 1.5 servings, water, sleep, recovery, custom food and recipe, meal planning, grocery estimate and purchase, interval start and stop, habit entry, measurement, weekly and monthly saved reports, default ChatGPT preview excludes fixture name |
| Data | Local image upload and JPEG processing, JSON export with photo, validation and replacement, photo visible after offline reload, restored permission disabled. Rejected duplicate water ID, future schema, orphan set, injected HTML, negative performance and non-image data URL before replacement |
| Lifecycle | Temporary project subpath origin, cache installation, future switch and cancellation, rollback of a throwing transaction callback, session pause/resume, rest extension/pause/offline reload/resume/skip, in-progress snapshot across plan change, stale second writer rejected, offline logging, controlled worker update and persisted session/sets. No unexpected page requests observed on lifecycle flow |

During testing, an empty optional prescription note initially blocked quick workouts. The validator now accepts null optional notes. A success message intercepted taps in the report flow. The overlay now ignores pointer events. Both flows were rerun. No known unresolved critical defect was observed in the tested paths. This is not an independent security or medical audit.

## Performance sample

One warm offline Chromium run at 375 × 812 after writing 10,000 food entries, 10,000 sets and 1,000 workouts took 643 ms from reload request to visible navigation. Synchronous route handlers measured 3.6 ms Train, 7.9 ms Nutrition, 12.9 ms Progress, 15.5 ms Monthly report, 4.1 ms Coach and 2.4 ms Today. A coarse Chromium heap reading was 19 MB. Timing excludes post-handler painting and does not predict iPhone speed. No long-history photo stress, thermal, power, leak or storage eviction benchmark was performed.

## Reproduction

From the extracted root run `node tests/domain.test.js`. For browser tests, use a development machine with Python, Playwright and Chromium. Set CHROME to the binary path if it differs from /usr/bin/chromium. Serve the project at http://localhost:3000/ with `python3 -m http.server 3000 --bind 127.0.0.1`. Run each script separately from another terminal.

- `python3 tests/mobile.py`
- `python3 tests/lifecycle.py` starts its own temporary subpath server and updates only a disposable copy.
- `python3 tests/performance.py`

Use a controlled local server only. Scripts can replace the database of their isolated test origin and launch Chromium without the browser sandbox in this environment. No test scripts run when visiting the app.

## Unverified before release

1. Run [installation checks](IPHONE.md) on a physical iPhone in both Safari and standalone mode. Inspect notch, home indicator, keyboard focus, zoom, landscape fallback, dark/light changes, contrast, VoiceOver focus and reduced motion. Verify every tap target with Accessibility Inspector.
2. Confirm photo capture, HEIC decoding where supported, comparison and deletion, Files downloads, private profile exchange, clipboard, share sheet, iOS storage behavior, permissions, device reboot and app termination with an active workout.
3. Test service worker updates on the deployed HTTPS hostname, prolonged offline use, quota denial, low-memory restore and recovery from browser storage eviction using a separately stored backup.
4. Additional manual regression is needed for every individual builder branch, schedule exception, exercise substitution, archived or restored revision, all imported adjustment decisions, all report privacy combinations, long-running experiments, timer background suspension and accessibility across every sheet. Automated sampling does not certify all combinations. Review [limitations](LIMITATIONS.md).
