# 4ARKS Asset Tracking System

4ARKS is a QR-based asset tracking system built as an npm-workspaces monorepo. It includes a Next.js App Router frontend, an Express/TypeScript API, PostgreSQL/Prisma migrations and seed data, role-based sessions (Admin, Department Head, Staff), scoped asset inventory, QR labels and public lookup, serialized allotment/transfer/return workflows with append-only custody history, and role-scoped reports with CSV export.

## Requirements

- Node.js 20.9+ (Node.js 22 LTS recommended) and npm
- PostgreSQL 14+ for the backend and database-backed application features

## Windows PowerShell setup

From the project root:

```powershell
npm install
Copy-Item .env.example backend/.env
```

Edit `backend/.env` and set the Neon pooled `DATABASE_URL` and direct `DIRECT_URL`. Do not commit this file. The example URLs below contain placeholders only:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@YOUR_NEON_POOLER_HOST/DATABASE?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@YOUR_NEON_DIRECT_HOST/DATABASE?sslmode=require"
```

Run both apps in development:

```powershell
npm run dev
```

Frontend: <http://localhost:3000>  
API health check: <http://localhost:4000/api/health>

Other useful commands:

```powershell
npm run dev:frontend
npm run dev:backend
npm run lint
npm run build
npm run db:generate
npm run db:migrate
npm run db:seed
```

`db:generate` needs the Prisma environment variables. Use migrations (`db:deploy` for the existing production branch), not `db:push`, to update the database.

## Evaluation demo accounts and seed data

The Prisma seed creates fictional departments, three evaluator accounts (`admin@demo.com`, `hod@demo.com`, `staff@demo.com`), an additional fictional staff record, assets, active allotments, and immutable history. The seed is repeatable and does not delete data. Existing asset history is never updated or removed. Demo accounts are for evaluation only; do not use these accounts or credentials for production access. There is no public registration route.

Set these three values privately in the backend environment before seeding: `DEMO_ADMIN_PASSWORD`, `DEMO_HOD_PASSWORD`, and `DEMO_STAFF_PASSWORD`. Use separate randomly generated passwords of at least 16 characters. Never use `NEXT_PUBLIC_` variables for passwords: Next.js embeds those values in browser-delivered code. Do not add actual passwords to `.env.example`, source files, or Git. The login page's “Try Demo Account” section retrieves only public account labels, roles, and email addresses from the API; evaluators must enter the password separately. Share actual credentials through the designated evaluation channel, not this repository.

**Optional public demo:** Setting `PUBLIC_DEMO_LOGIN=true` on the backend intentionally changes this behavior: `/api/auth/demo-accounts` publicly returns the configured demo passwords, and selecting a demo account fills both fields. Everyone can use these accounts, including the admin account. Enable this only with disposable demo data, never real or sensitive data; leave it disabled elsewhere. Changing the environment passwords does not change existing database passwords: update the demo accounts through the seed when needed.

With a configured PostgreSQL `DATABASE_URL`, provision demo data in the target database (including a deployed database) using:

```powershell
npm run db:deploy
npm run db:generate
npm run db:seed
```

The seed requires `DEMO_ADMIN_PASSWORD`, `DEMO_HOD_PASSWORD`, and `DEMO_STAFF_PASSWORD` to be set in the backend environment running this command. It fails rather than skipping when they are missing or shorter than 16 characters. Passwords are bcrypt-hashed with cost 12; the seed never prints them.

## PostgreSQL options

PostgreSQL is **not confirmed installed locally**: `psql`, `postgres`, and `pg_ctl` were not found in this environment. If you already have PostgreSQL installed on Windows, ensure its `bin` folder is on PATH and confirm with `psql --version`.

- **Hosted:** create a PostgreSQL database with a provider of your choice (for example Neon, Supabase, or Render), copy its connection string, and set it as `DATABASE_URL` in `backend/.env`. Use the provider's SSL-required URL/options where specified; keep credentials private.
- **Local:** install PostgreSQL for Windows from <https://www.postgresql.org/download/windows/> (the EDB installer includes the server and command-line tools), set a password during installation, then create a database using pgAdmin or `createdb`. Put your own username, password, host, port and database in `DATABASE_URL`.
- If Docker Desktop is available, you may also run PostgreSQL in a container, but this project does not start or manage a database container automatically.

## Architecture and dependencies

- `frontend/`: Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Lucide React icons and html5-qrcode for camera scanning. The authenticated workspace uses a top navigation shell; QR label pages include print styles. Radix Slot, CVA, clsx and tailwind-merge are available as shadcn-style building blocks.
- `backend/`: Express 5 API with TypeScript, Zod validation, cookie-parser, CORS for the configured frontend origin, bcrypt password checks, JWT sessions and backend QR PNG generation. Feature routers live in `src/modules/` (`health`, `auth`, `assets`, `allotments`, `reports`).
- `backend/prisma/`: Prisma schema, SQL migrations and repeatable seed. PostgreSQL stores users, departments, assets, allotments, immutable asset history and auth sessions; see `docs/architecture.md` for models and invariants.
- Root: npm workspaces, `concurrently` to run both development servers, and Prettier for formatting. ESLint is configured per app.
- `docs/architecture.md`: module boundaries, routes, roles, data invariants, QR flow and reporting. `docs/WALKTHROUGH_SCRIPT.md` is the 5–8 minute live-app walkthrough script. `design/` holds standalone visual references and the manual Figma-import package; no Figma file or integration exists.

Run both apps with `npm run dev` and open the frontend at `http://localhost:3000`. Configure `FRONTEND_URL` for Express CORS, `NEXT_PUBLIC_API_URL` for the browser API base, and `PUBLIC_APP_URL` for QR label links. Defaults support local development on ports 3000 and 4000.
# Database and authentication setup

The backend uses PostgreSQL via Prisma. Copy `.env.example` to `backend/.env`, set the pooled `DATABASE_URL` and direct `DIRECT_URL`, and replace `JWT_SECRET` with a randomly generated secret of at least 32 characters. Then run:

```sh
npm run db:generate
npm run db:migrate
npm run dev:backend
```

The backend establishes a PostgreSQL connection during startup and exits with an error if it cannot connect. `npm run db:status` reports migration status; production deployments should use `npm run db:deploy`.

The Prisma graph links users and assets to departments, allotments to assets/departments/optional staff, and audit history to the asset, acting user, and optional old/new departments and staff. Restrictive foreign keys preserve referenced records. PostgreSQL adds a partial unique index so an asset may only have one allotment whose `returnedAt` is null, and a trigger makes `AssetHistory` append-only. Asset codes and department codes are unique.

Authentication endpoints are `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, and the public `GET /api/auth/demo-accounts` (account labels, roles and emails; also demo passwords only when `PUBLIC_DEMO_LOGIN=true`). Login compares the password with its bcrypt hash, creates a server-side `AuthSession`, and places a short-lived HS256 JWT in the `4arks_session` HttpOnly, SameSite=Strict cookie (`Secure` in production; path `/api`). Middleware verifies signature, issuer, audience, expiry, and active session on protected requests. Logout revokes the session and clears the cookie. Asset, allotment and report routes enforce role and department scope server-side: Admin organization-wide, Department Head own department, Staff only currently allotted assets. See `docs/architecture.md` for the full route and permission map.

New accounts should be provisioned by a trusted administrative process and store `bcrypt.hash(password, 12)` in `passwordHash`; public registration is intentionally not exposed.

## QR module

Set `PUBLIC_APP_URL` to the public frontend origin (for example `https://assets.example.com`) before creating assets. On asset creation, the API stores a `qrCodeRef` URL of the form `/scan/AST-YYYY-NNNN`; the value is constructed on the server and is not client-controlled. QR PNGs are rendered by the backend `qrcode` library. The authenticated `GET /api/assets/qr-labels` route returns role-scoped labels for printable sheets and `GET /api/assets/:id/qr.png` downloads one PNG. Staff only receive labels for assets currently allotted to them; department heads are scoped to their department; admins can see all.

Anyone can view `/scan/:assetCode`. The public `GET /api/public/assets/:code` endpoint validates the code and returns only name, asset code, category, department name, room, and status. It never serializes the private asset record. The signed-in asset detail route remains protected by the existing session middleware and role scopes, so purchase date, cost, and allotment information are not public.

The scanner at `/scan` loads `html5-qrcode` in the browser and requests the environment-facing camera with `getUserMedia` through that library. Camera access requires HTTPS in deployed environments (localhost is allowed for development). If permission is blocked, allow Camera for the site in the browser's site settings and allow camera access for the browser in device settings; the scanner also accepts a QR image from the device without camera access. After decoding, the browser accepts only a same-origin `/scan/<asset-code>` URL, verifies it against the public API, ignores further callbacks while that lookup is in progress, and navigates to the public page. Invalid links, unknown assets, connection failures, and denied camera permissions have separate messages. The label page at `/qr-labels` offers individual PNG downloads and a browser print sheet.

### QR API flow and manual checks

1. `POST /api/assets` authenticates the user, enforces create permissions, allocates the unique asset code under a database advisory lock, then persists its public QR URL in `qrCodeRef`.
2. `/api/assets/:id/qr.png` or `/api/assets/qr-labels` checks the existing role scope and encodes that URL as a PNG. The label sheet uses print CSS for aligned labels.
3. The device camera decodes that URL; the client validates its format, calls `GET /api/public/assets/:code`, and redirects only when the API confirms the asset exists.
4. The public endpoint responds with an explicit allowlist. The authenticated `GET /api/assets/:id` endpoint remains the route for private details.

With a configured database and a logged-in test account, verify a generated valid label opens its asset, an arbitrary QR payload shows the invalid-link message, a syntactically valid deleted/nonexistent code displays not found, camera denial shows the permission guidance, and scanning a label repeatedly causes only one lookup/navigation. Test camera access on a physical phone over HTTPS; automated builds cannot grant camera permissions or emulate a real camera.
