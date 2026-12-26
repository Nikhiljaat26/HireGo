# HireGo Web

React + TypeScript frontend starter for the HireGo platform.

## Run locally
1. Install Node.js 20+.
2. Copy `.env.example` to `.env` and set `VITE_API_BASE_URL`.
3. Run `npm install`.
4. Run `npm run dev`.
5. Open http://localhost:5173.

## Backend contract currently expected
- `POST /api/auth/login` — `{ email, password }`
- `POST /api/auth/register` — `{ name, email, password, role }`
- `GET /api/users/me` — authenticated user profile
- `GET /api/v1/public/jobs` — public jobs (optional at this stage)

The auth adapter accepts common token field names (`token`, `accessToken`, `jwt`) and profile role names (`role`, `userRole`). Confirm the exact DTO response in the running backend before production use.

## Important
This is the first web application increment: public landing page, separate candidate/recruiter/admin sign-in screens, candidate/recruiter registration entry points, guarded role dashboards, and API integration scaffolding. It does **not** claim that recruiter document verification, AI assessments, job workflows, admin operations, or notifications are complete. Those require their corresponding backend APIs and will be implemented and tested in later increments.
