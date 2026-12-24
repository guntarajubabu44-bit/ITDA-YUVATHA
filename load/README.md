# Load tests (k6)

`k6/yuvatha.js` drives the four busiest paths at once:

| Scenario             | What a user does                                                 | Executor                                  |
| -------------------- | ---------------------------------------------------------------- | ----------------------------------------- |
| `scheme_list`        | Browses and searches `GET /api/schemes`                          | ramping VUs                               |
| `login`              | Signs in: password, then the one-time code                       | ramping VUs                               |
| `application_submit` | Signs in and submits an application with every required document | shared iterations, one per seeded student |
| `reports`            | An ITDA administrator opens `GET /api/reports`                   | ramping VUs                               |

Profiles (`-e PROFILE=`):

| Profile                | Browsers | Logins | Submitters | Report readers | Steady state |
| ---------------------- | -------- | ------ | ---------- | -------------- | ------------ |
| `smoke` (default, CI)  | 2        | 2      | 2          | 1              | 30 s         |
| `load` (expected peak) | 150      | 20     | 20         | 10             | 5 min        |
| `stress` (3x peak)     | 450      | 60     | 60         | 30             | 5 min        |

Thresholds (the run fails if any is missed) match the
[performance targets](../docs/runbook.md#performance-targets): fewer than 1% failed requests,
more than 99% of checks passing, and a p95 latency per endpoint.

## Prerequisites

The server must run with `OTP_MODE=test` (the API returns the code, so the test can finish the
sign-in) and `LOAD_TEST_MODE=true` (per-IP sign-in limits off). Both are refused or ignored in
production. Seed a pool of students at least as large as `LOAD_STUDENTS`:

```sh
SEED_LOAD_STUDENTS=50 SEED_ADMIN_PASSWORD='<12+ chars>' SEED_STUDENT_PASSWORD='<12+ chars>' \
  npm run seed:demo -w server
```

Re-run the seed before each run: each student can apply once, and the seed clears the pool's
applications.

## Run

Install k6 (https://grafana.com/docs/k6/latest/set-up/install-k6/), then:

```sh
k6 run -e PROFILE=smoke \
  -e SEED_STUDENT_PASSWORD=... -e SEED_ADMIN_PASSWORD=... \
  load/k6/yuvatha.js
```

| Variable                         | Default                       | Meaning                                                |
| -------------------------------- | ----------------------------- | ------------------------------------------------------ |
| `API_URL`                        | `http://localhost:5000`       | Where `/api` is served                                 |
| `STUDENT_ORIGIN`                 | `http://localhost:5174`       | Must equal the server's `CLIENT_STUDENT_URL`           |
| `ADMIN_ORIGIN`                   | `http://localhost:5173`       | Must equal the server's `CLIENT_ADMIN_URL`             |
| `LOAD_STUDENTS`                  | `50`                          | Seeded pool size; the number of applications submitted |
| `ADMIN_IDENTIFIER`, `ADMIN_ROLE` | `+919999990003`, `itda_admin` | Report reader (ITDA admins have no authenticator step) |

`k6 run --out json=results.json ...` keeps raw results; the summary at the end lists each
threshold and p95.
