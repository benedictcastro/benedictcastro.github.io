# Personal Fitness 2027

An iPhone-first, single-person fitness journal. Deploy this directory as static files on a dedicated HTTPS origin. No account, build, API key, paid service or runtime package is required. Personal records live in IndexedDB on the device.

**Release candidate.** See [QA evidence](docs/QA.md) and [limitations](docs/LIMITATIONS.md) before relying on the app. Physical iPhone Safari and Home Screen validation remains necessary. This software offers tracking and estimates. It cannot provide medical assessment, clearance or treatment.

- [Publish from an iPhone or computer](docs/DEPLOY.md)
- [Install on iPhone and check offline use](docs/IPHONE.md)
- [User guide](docs/GUIDE.md)
- [Architecture, calculations and backup format](docs/ARCHITECTURE.md)
- [Plan and coaching imports](docs/IMPORTS.md) · [JSON Schema](plan.schema.json)
- [Attribution and licensing](LICENSE.md) · [Changes](CHANGELOG.md)

[Mobile upgrade and interaction guide](docs/REDESIGN.md)

## Local development

From the extracted root, run `python3 -m http.server 3000 --bind 127.0.0.1` and open http://localhost:3000/ on that machine. Opening index.html as a file cannot install a service worker. Use real HTTPS for a phone. Tests are separate from the application. No sample data loads into the app.

Always change the cache version in sw.js when changing deployed assets. Keep the app on the same origin. Never commit backups, photos, health data or the original requirements document. GitHub Pages project paths on a single host share an origin. Use a dedicated host if other projects on it are outside your control.
