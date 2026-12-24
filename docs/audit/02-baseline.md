# YUVATHA baseline capture runbook

This runbook records the current checkout baseline and gives repeatable commands for future
test/build/screenshot comparisons. Commands use PowerShell syntax for Windows. Run E2E suites
sequentially: both client Playwright configs can start `Frontend/` on port 5173.

## Current observed baseline

| Check                                      | Result at audit time                                                                                                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                 | Pass. Server: 177 Node tests + 23 Jest tests; `client-student`: 11 files / 29 tests; `client-admin`: 11 files / 24 tests.                                                                                                           |
| `npm --prefix Frontend test`               | Pass. 33 files / 83 tests.                                                                                                                                                                                                          |
| `npm run build`                            | Pass for `client-student` and `client-admin`. Vite warns about chunks >500 kB for student; third-party Zod purity comments produce Rollup warnings.                                                                                 |
| `npm --prefix Frontend run build`          | Pass. Vite warns about a >500 kB chunk and third-party Zod purity comments.                                                                                                                                                         |
| `npm run lint`                             | Fail: `client-student/src/features/youth/CertificatesPage.jsx:11` has unused `dateInputValue`; two `react-hooks/exhaustive-deps` warnings in `NotificationsPage.jsx:47`. Frontend source is not included in this root lint command. |
| `npm run format:check`                     | Fail: Prettier reported 30 files. It does not include `Frontend/`.                                                                                                                                                                  |
| `npx eslint Frontend\src`                  | Pass with 2 `react-hooks/exhaustive-deps` warnings in `Frontend/src/features/notifications/NotificationsPage.jsx:46`.                                                                                                               |
| `npx prettier --check Frontend\src`        | Fail: Prettier reported 108 files; the active unified app is not included in root `format:check`.                                                                                                                                   |
| `npm --prefix Frontend run test:e2e`       | Blocked: 3 tests did not launch because Playwright Chromium executable is missing.                                                                                                                                                  |
| `npm --prefix client-student run test:e2e` | Blocked: Chromium executable missing. The parallel audit attempt also collided with the other E2E web server on port 5173; rerun sequentially after browser installation.                                                           |
| `client-admin` E2E                         | No package E2E script/config found.                                                                                                                                                                                                 |

### Built assets

Raw minified JS/CSS sums under each built `dist/assets` directory:

| App               |  JS bytes | CSS bytes |               Largest JS chunk |
| ----------------- | --------: | --------: | -----------------------------: |
| `Frontend/`       | 1,694,775 |    46,579 |                        602,585 |
| `client-student/` |   951,403 |    40,476 |                        544,517 |
| `client-admin/`   | 1,220,269 |    31,243 | 474,521 (chart chunk: 439,930) |

## Capture test/build output

From the repository root, create a temporary output folder outside the repo:

```powershell
$out = Join-Path $env:TEMP 'yuvatha-audit-baseline'
New-Item -ItemType Directory -Force $out | Out-Null

npm run lint 2>&1 | Tee-Object (Join-Path $out 'lint.txt')
$lintExit = $LASTEXITCODE
"exit=$lintExit" | Add-Content (Join-Path $out 'lint.txt')

npm run format:check 2>&1 | Tee-Object (Join-Path $out 'format-check.txt')
$formatExit = $LASTEXITCODE
"exit=$formatExit" | Add-Content (Join-Path $out 'format-check.txt')

npm test 2>&1 | Tee-Object (Join-Path $out 'workspace-tests.txt')
$testExit = $LASTEXITCODE
"exit=$testExit" | Add-Content (Join-Path $out 'workspace-tests.txt')

npm run build 2>&1 | Tee-Object (Join-Path $out 'workspace-build.txt')
$buildExit = $LASTEXITCODE
"exit=$buildExit" | Add-Content (Join-Path $out 'workspace-build.txt')
```

The root commands do not cover the active unified app. Capture it separately:

```powershell
npm --prefix Frontend test 2>&1 | Tee-Object (Join-Path $out 'frontend-tests.txt')
$frontendTestExit = $LASTEXITCODE
"exit=$frontendTestExit" | Add-Content (Join-Path $out 'frontend-tests.txt')

npm --prefix Frontend run build 2>&1 | Tee-Object (Join-Path $out 'frontend-build.txt')
$frontendBuildExit = $LASTEXITCODE
"exit=$frontendBuildExit" | Add-Content (Join-Path $out 'frontend-build.txt')
```

Do not run the student and unified E2E commands simultaneously. Install the matching Playwright
Chromium browser once per dependency context if it is absent, then capture results:

```powershell
Push-Location Frontend
npx playwright install chromium
npm run test:e2e 2>&1 | Tee-Object (Join-Path $out 'frontend-e2e.txt')
$frontendE2eExit = $LASTEXITCODE
"exit=$frontendE2eExit" | Add-Content (Join-Path $out 'frontend-e2e.txt')
Pop-Location

Push-Location client-student
npx playwright install chromium
npm run test:e2e 2>&1 | Tee-Object (Join-Path $out 'student-e2e.txt')
$studentE2eExit = $LASTEXITCODE
"exit=$studentE2eExit" | Add-Content (Join-Path $out 'student-e2e.txt')
Pop-Location
```

`client-admin` needs an approved E2E setup before it can have equivalent automated browser
coverage. Current Vitest runs are not coverage-instrumented; add a coverage reporter and thresholds
only after the team selects a baseline target.

## Capture screenshots for every page

### Prerequisites

1. Decide which app tree is the canonical screenshot target. Root `npm run dev` serves the API and
   `Frontend/` at `http://127.0.0.1:5173`; it does not serve the source under `client-admin/`.
2. Start the API with the approved local environment and start the canonical UI. Do not use
   production credentials or copy tokens into the repository.
3. Use a disposable, approved account for each required role. Generate separate Playwright storage
   state files through the normal login flow (student, ITDA Admin, State Admin, Super Admin); keep
   them under `$env:TEMP`, never commit them.
4. Use non-sensitive seeded record IDs for dynamic detail routes. The audit cannot supply IDs or
   account credentials that are not present in the repository.
5. Capture both desktop and mobile viewports at minimum; include dark mode only if it is an
   approved supported mode. Keep language and viewport consistent between baseline and redesign.

### Single-page command template

Run from the canonical app directory so `npx` resolves its installed Playwright CLI. The CLI
supports `--load-storage`, `--full-page`, viewport, color scheme, and locale:

```powershell
$shots = Join-Path $env:TEMP 'yuvatha-audit-baseline\screenshots'
New-Item -ItemType Directory -Force $shots | Out-Null

npx playwright screenshot `
  --browser chromium `
  --full-page `
  --viewport-size "1440,1000" `
  --lang en `
  --load-storage (Join-Path $env:TEMP 'yuvatha-audit-baseline\state-admin.json') `
  http://127.0.0.1:5173/admin/applications `
  (Join-Path $shots 'state-admin-applications-desktop.png')

npx playwright screenshot `
  --browser chromium `
  --full-page `
  --viewport-size "390,844" `
  --lang en `
  --load-storage (Join-Path $env:TEMP 'yuvatha-audit-baseline\state-admin.json') `
  http://127.0.0.1:5173/admin/applications `
  (Join-Path $shots 'state-admin-applications-mobile.png')
```

Omit `--load-storage` for public routes. Repeat this command for every concrete page in the route
inventories in [00-current-state.md](./00-current-state.md), using the correct role state for
protected routes. Include list, detail, create/edit, reports, settings, notifications, and
not-found pages. For path parameters (for example `:id` or `:slug`), substitute a non-sensitive
seeded value. The current E2E setup covers only three public/protected-route behaviors per app and
does not yet provide role-specific storage-state fixtures, so screenshots of every protected page
require an approved test-account/fixture decision.

The package `dev` scripts for `client-student` and `client-admin` also start `Frontend/`. To capture
the separate source trees after a build, start their Vite preview from their own directories (and
use the resulting port in the screenshot URL):

```powershell
# Terminal A: from the repository root; leave this process running.
Set-Location client-student
npx vite preview --host 127.0.0.1 --port 4173
```

```powershell
# Terminal A: from the repository root; leave this process running.
Set-Location client-admin
npm run preview -- --host 127.0.0.1
```

Build the corresponding package first. Capture screenshots from a second terminal against
`http://127.0.0.1:4173` for student and `http://127.0.0.1:4174` for admin while the preview is
running. `client-admin` has a `preview` script, while its `dev` script does not serve its own source.

### Screenshot naming and review

Use a stable structure such as:

```text
screenshots/
  frontend/
    public/
    student/
    itda-admin/
    state-admin/
    super-admin/
  client-student/
  client-admin/
```

For each UI PR, compare the same route, record, language, role, viewport, color scheme, and browser.
Review layout shifts, text wrapping, clipped controls, horizontal scroll, loading/empty/error states,
and visible keyboard focus. Screenshots are visual evidence, not a substitute for keyboard,
screen-reader, or automated accessibility checks.
