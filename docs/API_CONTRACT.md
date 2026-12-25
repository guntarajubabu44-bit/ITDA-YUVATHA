# API contract workflow

`Backend/src/docs/openapi.js` is the source of truth served at `/api/v1/docs.json`.
Update its path, request, response, and error schemas whenever a route or payload changes.
Keep the documented response envelope aligned with `sendResponse` and the error codes
returned by the centralized error handler.

After changing the contract, run `npm run gen:api` in `Frontend`. This imports the same
OpenAPI object and writes `Frontend/src/services/generated/api.d.ts`; commit that file
with the backend contract change. CI regenerates the declarations and fails if they
change, which catches stale generated output. Frontend wrappers should keep their
existing exports and adapt backend response differences at the service boundary.

For behavior changes, add a backend route test and a frontend adapter test. Prefer
request/response examples that use the exact serialized shape returned by the API,
including pagination and localized error codes.
