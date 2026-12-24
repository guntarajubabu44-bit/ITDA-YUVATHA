# 0012. Telugu first, English second

- Status: Accepted
- Date: 2026-12-20

## Context

Most students read Telugu first. Administrators mostly work in English.

## Decision

The classic student site opens in Telugu; English is a switch away and remembered on the device.
Every string is in `src/locales/te.json` and `en.json`; missing English falls back to Telugu and
missing Telugu to English. Telugu text uses Noto Sans Telugu.

## Consequences

- A new string is added to both files in the same change.
- Tests that assert English copy switch the language first (see `client-student/e2e/support.js`).
