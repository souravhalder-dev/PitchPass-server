# PitchPass Server (Express + TypeScript + Prisma + PostgreSQL)

Backend REST API for the PitchPass Turf & Court Booking platform.

## Live Links
- **Live Server API:** https://pitchpass-server.vercel.app *(health: https://pitchpass-server.vercel.app/api/health)*
- **Live Client App:** https://pitchpass-client.vercel.app
- **Client Repository:** https://github.com/souravhalder-dev/PitchPass-Client

## Demo Accounts
- **Admin:** `admin@pitchpass.com` / `Admin123!`
- **Turf Owner:** `owner@pitchpass.com` / `Owner123!`
- **Player:** `player@pitchpass.com` / `Player123!`

## Scripts
- `npm run dev` — Start dev server with `tsx watch`
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled production server
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:push` — Push schema to PostgreSQL
- `npm run prisma:seed` — Seed demo users, 8 turfs, and sample bookings/payments

## API Modules
- `/api/auth` — Register, login, Google ID token verification, logout, `/me`
- `/api/turfs` — Public search/filter/sort/pagination listing, live availability slots, owner/admin CRUD
- `/api/bookings` — Serializable no-double-book reservation, role-scoped lists, status transitions, delete
- `/api/payments` — Stripe Checkout session creation, server-side session verification, webhook handler, admin audit list
- `/api/admin` — User list, role updates, block/unblock
- `/api/dashboard` — Role-specific real-time DB stats & chart aggregations

## Environment Variables
See `.env.example` for all required variables (`DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GOOGLE_CLIENT_ID`).
