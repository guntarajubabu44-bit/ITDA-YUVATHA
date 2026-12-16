# Yuvatha Admin

This is the separate administrator frontend for State Admin and ITDA Admin roles. It is deployed independently from `client-student` and should be served from the configured `CLIENT_ADMIN_URL` origin.

Run the workspace from the repository root with `npm run dev -w client-admin`, or run `npm run dev` to start the API and both frontends. Configure `VITE_API_URL` and `VITE_CLIENT_STUDENT_URL` for deployment.
