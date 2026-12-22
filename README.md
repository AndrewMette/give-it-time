# give-it-time
Personal fitness data tracker

A mobile-first PWA for tracking weight, calories eaten, and calories burned through exercise. All data stays on the device in IndexedDB; there is no backend.

## Stack

- React 19 + TypeScript, built with Vite
- MUI for components, with light/dark themes that follow the device setting
- React Router for page routing
- [`idb`](https://github.com/jakearchibald/idb) for typed IndexedDB access
- `vite-plugin-pwa` for the web app manifest and offline service worker
- Jest + Testing Library for tests, with `fake-indexeddb` for storage tests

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

To try it on a phone, run `npm run dev -- --host` and open the printed network URL on a device on the same Wi-Fi.

## Layout

```
src/
  main.tsx        entry point: creates the browser router and renders <App>
  App.tsx         theme provider + router provider
  theme.ts        MUI theme
  routes.tsx      route table and bottom-navigation items
  components/     shared UI (AppLayout: app bar, page outlet, bottom nav)
  pages/          one component per route
  db/             IndexedDB schema (db.ts) and one module per object store
  test/           Jest environment, setup, and test helpers
```
