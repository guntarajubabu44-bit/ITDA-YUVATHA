# Yuvatha Admin

This is the separate administrator frontend for State Admin and ITDA Admin roles. It is deployed independently from `client-student` and should be served from the configured `CLIENT_ADMIN_URL` origin.

Run the workspace from the repository root with `npm run dev -w client-admin`, or run `npm run dev` to start the API and both frontends. Configure `VITE_API_URL`, `VITE_CLIENT_STUDENT_URL` and `VITE_SOCKET_URL` for deployment. `VITE_SOCKET_URL` is the origin that serves `/socket.io/`: the API in local development (`http://localhost:5000`), or the admin site's own origin behind the bundled Nginx. Pass it as a Docker build arg; docker-compose and the CI workflow (`ADMIN_SOCKET_URL`) already do. Without it the app works, but without live updates.

## Role workspaces

Each administrator role opens on its own workspace, built on `@yuvatha/ui`. The existing pages are
still linked from the sidebar, and no admin API changed.

- **ITDA Review desk** (`/itda-admin/review`): a live queue with saved views (stored in the
  browser), a document viewer that zooms and rotates, the scheme's document checklist, remark
  templates and bulk forwarding of fully verified applications. Shortcuts work when you are not
  typing in a field: `J`/`K` move through the queue, `V` verifies, `R` rejects (it needs a remark),
  `F` forwards and `?` lists them.
- **State Decision board** (`/state-admin/board`): a kanban grouped by decision, a side drawer for
  approve or reject, a MapLibre district map with counts, and CSV/PDF exports. The map is a
  **schematic** tile layout, not boundaries. To show official boundaries, pass licensed GeoJSON
  (Survey of India or APSAC) to `<DistrictMap geojson>`.
- **Super Admin Command center** (`/super-admin/command`): live KPIs, an audit stream with filters,
  activation of administrator accounts, a scheme builder with an eligibility preview, and system
  health.
- **Shared**: dark mode, a command palette on `Ctrl+K` that only lists the role's own screens, and
  an inactivity warning before sign-out. Set `VITE_ADMIN_SESSION_TIMEOUT_MINUTES` to match the
  server's `ADMIN_SESSION_TIMEOUT_MINUTES` (default 30).

Per-role end-to-end flows run against the real API and a throwaway MongoDB database
(`yuvatha_e2e_admin`, dropped and re-seeded by each spec):

```bash
npm run test:e2e:roles -w client-admin          # add PLAYWRIGHT_CHANNEL=chrome to use installed Chrome
```
