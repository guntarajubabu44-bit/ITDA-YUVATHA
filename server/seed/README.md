# Nellore location data

The public historical directory is Census 2011 data in `shared/nellore-villages-2011.mjs`: all 46 sub-districts and 1,197 village records for district code 550. Eight town records are excluded. This Census source has no panchayat hierarchy, so none is included. The source link and Census codes are preserved in the data.

The optional normalized seed below remains a separate importer for future verified LGD records; its expected 36/940/1,177 counts refer to that LGD dataset, not the historical Census directory. Do not use it to replace or relabel the 2011 records.

The three JSON files in `data/` are intentionally empty until verified LGD records are available. The seed exits before connecting to MongoDB if any file is missing or has no rows. Do not populate them with estimated names or codes.

Expected records:

- `nellore_mandals.json`: `{ "lgdCode": "...", "name": "...", "nameTe": "...", "revenueDivision": "..." }`
- `nellore_panchayats.json`: `{ "lgdCode": "...", "name": "...", "nameTe": "...", "mandalLgdCode": "..." }`
- `nellore_villages.json`: `{ "lgdCode": "...", "name": "...", "nameTe": "...", "panchayatLgdCode": "..." }`

Run from `Backend/` with `MONGODB_URI` set in the process environment: `npm run seed:nellore`. The optional `NELLORE_DISTRICT_LGD_CODE` value configures district metadata; it is not guessed or required. The script upserts records by LGD code, validates parent links, warns when totals differ from 36 mandals, 940 panchayats, and 1,177 villages, and prints the final database totals.

Administrators can import one CSV level at a time through `POST /api/admin/locations/import` as multipart fields `file` and `type` (`mandals`, `panchayats`, or `villages`). Panchayat CSVs require `mandalLgdCode`; village CSVs require `panchayatLgdCode` (or `parentLgdCode`). State administrators select an ITDA with `?itdaId=...`; ITDA administrators are always restricted to their assigned ITDA.
