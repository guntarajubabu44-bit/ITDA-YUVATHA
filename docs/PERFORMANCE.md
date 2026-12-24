# Notification fan-out performance

## Staging benchmark

No 100,000-user staging run has been performed from this workspace. Throughput and latency are therefore **not measured**; do not use estimated numbers for capacity planning.

Run `Backend/scripts/notification-fanout.k6.js` once against staging with `BASE_URL`, `ADMIN_TOKEN`, and `OPPORTUNITY_ID` set. Prepare one unpublished opportunity and 100,000 matching youth accounts. Seed test accounts without external notification grants so the run measures matching, in-app notification writes, and queue admission without contacting real users. The script publishes the opportunity once; use a fresh unpublished opportunity for each run.

Record the k6 summary, API response time, matched-user count, notification rows created, queue jobs admitted, worker throughput, database CPU/latency, Redis queue depth, and errors below:

| Run date | Matched users | API duration | Queue admission rate | Worker throughput | DB/Redis peak | Errors |
|---|---:|---:|---:|---:|---|---|
| Not run | — | — | — | — | — | Staging environment unavailable |

The endpoint response currently includes dispatch counters; use those together with database and queue metrics to calculate throughput. The benchmark needs staging telemetry to report defensible worker throughput.
