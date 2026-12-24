# 0009. Make the student site a PWA and cache hashed assets for a year

- Status: Accepted
- Date: 2026-12-20

## Context

Many students have intermittent 3G. Earlier, nginx sent `immutable` for every `.js` file,
including the unhashed service worker, so a client could keep an old release for a month.

## Decision

- `vite-plugin-pwa` precaches the app shell and public pages and shows `offline.html` when a
  navigation fails. Signed-in pages are not precached.
- Public, unauthenticated API responses are cached stale-while-revalidate for a day.
- nginx (`deploy/nginx/client-app.conf`), `_headers` and `vercel.json` cache `/assets/*` (content
  hashed) for a year as `immutable`, revalidate `index.html`, `sw.js`, `registerSW.js`,
  `firebase-messaging-sw.js` and the manifest on every load, cache other public files for a day,
  and gzip text.
- Web fonts load without blocking paint, with `display=optional` so a late font never moves text.

## Consequences

- A release reaches clients on their next visit; the service worker updates itself.
- Do not put unhashed scripts in `public/` without adding them to the no-cache list.
