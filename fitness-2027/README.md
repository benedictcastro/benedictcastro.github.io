# Personal Fitness 2027

[Open Fitness](https://benedictcastro.github.io/fitness-2027/) · [Changes](CHANGELOG.md) · [Test results and device checklist](QA_REPORT.md)

Personal Fitness is an iPhone-first, local workout log and 12-week training planner. It runs as a static web app with no account, analytics service, build step, CDN, remote fonts or runtime package installation. The app lives in the `fitness-2027/` directory of the GitHub Pages site.

## Use it on iPhone

1. Open the link in Safari while online. Choose Share → Add to Home Screen. Enable Open as Web App if offered.
2. Open the app from the icon and look for **Offline ready** under More. Wait for this before going offline. Use the same installation for day-to-day logging. Safari, a Home Screen app and a different browser profile may have separate storage.
3. In **Today**, tap the date or a weekday to inspect the assigned workout. Before the program starts, the next scheduled session is shown. Use **Change start date** to preview a different calendar. **Plan** also offers week, month, search and a program overview.
4. In a workout, enter actual weights and reps, then check the row. Tap a set number for type, RIR (reps in reserve), notes and more. Tap a previous result to copy it. The down arrow minimizes a session. Use the bar above the tabs to resume. Only checked work contributes to the saved totals. **Finish** opens a review before saving.
5. Under **More → Settings**, choose your time zone, appearance, motion, transparency, load convention and rest preferences. Readiness, sleep, energy, soreness and notes belong to your session. Measurements are in **Body log**.

iOS may suspend web apps or sounds while locked. Timers calculate from timestamps when the app resumes. The app cannot guarantee background alerts or lock-screen controls.

## Keep your records safe

- In **More → Data & backup**, choose **Full JSON backup** and save the file privately to Files. Verify the file periodically, particularly before updating, switching devices or clearing browser data. Exported JSON and CSV are plain text. Never commit them to this site. CSV is for analysis. Restore uses the full JSON backup.
- Restore validates first and asks before replacing local data. Back up the destination first. Keep a separate copy of the original. There is no automatic cloud sync. A persistent storage request in More can reduce eviction risk, subject to the browser.
- The existing IndexedDB name is `fitness2027:` plus the application directory path. Schema 2 retains `control`, `programs`, `exercises`, `routines`, `sessions` and `measurements`. The new optional `opaque` preference is absent on older installs. The early paint script mirrors only appearance options to a path-specific localStorage key. IndexedDB is authoritative.
- The bundled plan seeds an empty database. Existing plans and history stay on the device. Each session stores its own prescription snapshot. Scheduled adherence uses plan dates. Performance, volume, records and measurement trends use logged data. Use the counting rules under Progress for details. Charts show up to 80 recent observations with exact values in an expandable table. Weekly intervals without logs are left blank.
- Changing the host or deployment path can make existing browser records inaccessible. Keep the current URL. All paths on the same web origin share a security boundary. Keep the rest of the site trusted.

## Interface and code

Adaptive Glass uses deep emerald and pearl surfaces, restrained jade accents and local fitness imagery. The gradient is shaded for readable text. The floating navigation, toolbars and sheets use progressive enhancement for backdrop blur. Solid forms and set rows keep numerical entry stable. System appearance and explicit light and dark modes use separate palettes. Reduce Motion and Reduce Transparency have system and in-app controls.

| Files | Responsibility |
| --- | --- |
| `tokens.css`, `style.css` | Semantic palettes, materials, type scales, spacing, timing, states, safe areas, responsive components and opaque fallbacks |
| `index.html`, `js/appearance.js`, `js/app.js` | Early appearance, startup, lifecycle, settings, storage status, updates, backups and restore |
| `js/ui.js` | Hash navigation, per-route scroll, dock, icons, rings, forms, sheets, dialog focus and notifications |
| `js/plan.js` | Today, calendar, roadmap, routines, previews and prescription editing |
| `js/logger.js` | Session drafts, inline sets, clocks, progression prompts and workout review |
| `js/trends.js` | History, exercise library, records, measurements and accessible SVG plots |
| `js/core.js`, `js/storage.js` | Training rules, date math, statistics, validation and transactional persistence |
| `data/initial-workout-plan.json` | Original 84 daily prescriptions, 37 exercise variants and no completed logs |
| `assets/`, `manifest.webmanifest`, `sw.js` | Original app mark, local artwork, standalone metadata and scope-specific offline cache |

The visual materials approximate a native interface using CSS. The app uses system fonts, original inline SVG symbols, locally generated strength and cardio illustrations, and the existing recovery landscape.

## Development

Use Node 24 for the tests and Python 3.12+ for the local server and browser tests. A modern browser and a secure origin or localhost are enough to run the app itself. From the **repository root** or the parent directory of the extracted app, run

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Open [the local app](http://127.0.0.1:3000/fitness-2027/). The subdirectory and trailing slash matter. Use a fresh testing profile or a different loopback port for release testing to avoid a previously approved local service worker. Do not clear production website data to troubleshoot a local build.

### Tests

Run in the `fitness-2027/` directory with the server running. The browser suites use isolated profiles and synthetic test data. Browser dependencies are for development only.

```sh
TZ=America/New_York node _qa/unit.mjs
python3 -m venv /tmp/fitness-qa
. /tmp/fitness-qa/bin/activate
python -m pip install playwright openpyxl
python -m playwright install chromium webkit
npm install --prefix /tmp/fitness-qa axe-core@4.10.3
export AXE_PATH=/tmp/fitness-qa/node_modules/axe-core/axe.min.js
export FITNESS_URL=http://127.0.0.1:3000/fitness-2027/
for test in browser planning layout interaction populated resilience startup upgrade accessibility; do
  python "_qa/$test.py" || exit 1
done
python _qa/release.py
```

`CHROME` can point to a local Chromium executable. The release test reads the baseline with Git and needs history through `0ae1943`. For a source ZIP or shallow checkout, set `FITNESS_BASE` to a local copy of the previous app directory containing its index and service worker. With the original workbook held privately, run `python _qa/source.py /path/to/original.xlsx` to cross-check the seed.

## Release on GitHub Pages

Publish only the contents of this directory through the existing site repository’s `main` branch. The root site, the other app directories and Pages configuration are independent of this release. There is no build command. The manifest, worker registration and assets use relative paths. Keep the scope, manifest identity and start URL at `./`.

Before committing a shell change, increment `BUILD` in `sw.js`, include new runtime assets in its precache and run the tests. Check the Pages deployment for that commit and verify the HTTPS URLs. The worker stages the complete new shell and retains the approved version across launches until installation. For an existing installation, finish the workout, back up your data, close other app tabs, then use **More → Check for updates → Install update → Reload & update**. A pending update waits for the draft to end. Confirm **Offline ready** and the version in More after reload.
