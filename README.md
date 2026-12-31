# Give It Time

A mobile-first PWA for tracking weight, calories eaten, macros, and calories burned through exercise, and for seeing where your weight is heading. It's designed for a phone in portrait and works offline once installed.

All data stays on the device in IndexedDB; there is no backend or account. Settings → Data exports everything to a JSON backup file and imports it again (e.g. on a new phone).

## Features

- **Journal**: log food for any day, from saved foods and recipes or as one-off items, and see calories eaten, burned and net, with the macros you choose to track.
- **Activity**: walking, jogging, cycling, weight lifting and more, with calories burned from the 2024 Adult Compendium of Physical Activities (optionally adjusted for distance, elevation gain and weight carried), or your own figure for anything else.
- **Weight**: one weigh-in per day, with history.
- **Patterns**: charts of weight, net calories and each tracked macro (7-day averages) over 1 to 12 months, plus an estimate of your daily burn and predicted weight, learned from what you log.
- **Pantry**: saved foods with nutrition per serving, and recipes built from them.
- **Settings**: units (imperial or metric), which macros to track, your profile (for calorie estimates), backup, import and delete all data.

## Stack

- React 19 + TypeScript, built with Vite
- MUI for components, with light/dark themes that follow the device setting, and MUI X Charts on Patterns
- React Router for page routing
- [`idb`](https://github.com/jakearchibald/idb) for typed IndexedDB access
- `vite-plugin-pwa` for the web app manifest and offline service worker
- Jest + Testing Library for tests, with `fake-indexeddb` for storage tests
- oxlint for linting

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build for production (outputs `dist/` with the service worker) |
| `npm run preview` | Serve the production build locally, to test PWA install and offline mode |
| `npm test` | Run the tests |
| `npm run test:watch` | Run the tests in watch mode |
| `npm run test:coverage` | Run the tests with a coverage report |
| `npm run typecheck` | Typecheck the app and tests |
| `npm run lint` | Lint with oxlint |
| `npm run generate-pwa-assets` | Regenerate the app icons in `public/` from `public/favicon.svg` (commit the results) |

To try it on a phone, run `npm run dev -- --host` and open the printed network URL on a device on the same Wi-Fi. The service worker only runs in a production build, so use `npm run build && npm run preview -- --host` to test installing and offline use.

## Deploying

`npm run build` produces a static site in `dist/`; host it on any static file host. The host must:

- **Serve `index.html` for any path that isn't a file.** The app routes in the browser (`/weight`, `/pantry/abc123`, …), so opening or reloading one of those URLs must return `index.html` with status 200, not a 404. For example:
  - Netlify: a `public/_redirects` file containing `/* /index.html 200`
  - Vercel: `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` in `vercel.json`
  - nginx: `try_files $uri $uri/ /index.html;`
  - Cloudflare Pages does this automatically when there's no `404.html`.
- **Use HTTPS.** Service workers (offline use and installing) only work over HTTPS, or on `localhost`.
- **Not cache `index.html`, `sw.js` or `manifest.webmanifest` for long** (e.g. `Cache-Control: no-cache`), so devices find new versions. Files in `assets/` have content hashes in their names and can be cached forever.
- **Serve the app at the root of its domain.** The manifest's `start_url`, `scope` and `id` are `/`.

## Releasing

Bump `version` in `package.json` (it's shown at the bottom of Settings), then build and deploy. Open copies of the app find the new version within an hour, or when next opened, and show "A new version of Give It Time is available" with a Reload button. Until the user reloads, the version they're running keeps working with its own cached files.

If a release changes how data is stored, bump `DB_VERSION` in `src/db/db.ts` and add an upgrade step (see the comments there); never edit an existing one, since devices have already run it. Older backups are brought up to date by `migrate` in `src/db/backup.ts`.

## Layout

```
src/
  main.tsx        entry point: creates the browser router and renders <App>
  App.tsx         providers (theme, error notices, settings), startup steps, splash, update prompt
  routes.tsx      route table and bottom-navigation items
  theme.ts        MUI theme and chart colors
  dates.ts        local calendar dates (YYYY-MM-DD)
  units.ts        weight, distance and height conversions
  logDate.ts      the day a dated page shows (?date=…)
  pages/          one component per route
  components/     shared UI: layout and bottom nav, startup steps, date pickers, forms, data backup, update prompt
  db/             IndexedDB schema and upgrades (db.ts), one module per store, backup export/import
  foods/          nutrition math for foods and recipes, macro definitions
  exercises/      activities and MET values, calories-burned formulas
  patterns/       rolling averages, chart ticks, burn and weight predictions
  settings/       settings context and provider
  errors/         app-wide error notices for failed actions
  test/           Jest environment, setup, mocks and test helpers
```

## License

MIT
