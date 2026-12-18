# 4ARKS Asset Tracking System

Starter monorepo for the 4ARKS asset tracking application. It includes a Next.js App Router frontend, an Express/TypeScript API, PostgreSQL/Prisma configuration and a working health check. Authentication and business features are intentionally out of scope.

## Requirements

- Node.js 20.9+ (Node.js 22 LTS recommended) and npm
- PostgreSQL 14+ for database operations; the frontend/API health check can run without PostgreSQL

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
npm run db:push
```

`db:generate` needs the Prisma environment variables. Use migrations (`db:deploy` for the existing production branch), not `db:push`, to update the database.

## Evaluation demo accounts and seed data

The Prisma seed creates fictional departments, three evaluator accounts (`admin@demo.com`, `hod@demo.com`, `staff@demo.com`), an additional fictional staff record, assets, active allotments, and immutable history. The seed is repeatable and does not delete data. Existing asset history is never updated or removed. Demo accounts are for evaluation only; do not use these accounts or credentials for production access. There is no public registration route.

Set these three values privately in the backend environment before seeding: `DEMO_ADMIN_PASSWORD`, `DEMO_HOD_PASSWORD`, and `DEMO_STAFF_PASSWORD`. Use separate randomly generated passwords of at least 16 characters. Never use `NEXT_PUBLIC_` variables for passwords: Next.js embeds those values in browser-delivered code. Do not add actual passwords to `.env.example`, source files, or Git. The login page's “Try Demo Account” section retrieves only public account labels, roles, and email addresses from the API; evaluators must enter the password separately. Share actual credentials through the designated evaluation channel, not this repository.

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

- `frontend/`: Next.js App Router and React for the UI; TypeScript for types; Tailwind CSS v4 for styling; Lucide React for icons. `components.json` prepares shadcn/ui conventions, and Radix Slot, CVA, clsx and tailwind-merge are the small building blocks used by shadcn-style components. No generated shadcn components are added yet.
- `backend/`: Express 5 API with TypeScript; `cors` allows the configured frontend origin; `dotenv` loads local environment configuration. Feature routers belong in `src/modules/`.
- `backend/prisma/`: Prisma schema and PostgreSQL provider. `@prisma/client` is the typed database client; no connection is attempted by the health route.
- Root: npm workspaces, `concurrently` to run both development servers, and Prettier for formatting. ESLint is configured per app.
- `docs/architecture.md`: module boundaries and communication overview. Existing `design/README.md` documents the supplied product visual direction and is preserved.

The homepage makes a server-side request to `NEXT_PUBLIC_API_URL` and displays API status. Configure `FRONTEND_URL` for Express CORS. Defaults support local development on ports 3000 and 4000.
# Database and authentication setup

The backend uses PostgreSQL via Prisma. Copy `.env.example` to `backend/.env`, set the pooled `DATABASE_URL` and direct `DIRECT_URL`, and replace `JWT_SECRET` with a randomly generated secret of at least 32 characters. Then run:

```sh
npm run db:generate
npm run db:migrate
npm run dev:backend
```

The backend establishes a PostgreSQL connection during startup and exits with an error if it cannot connect. `npm run db:status` reports migration status; production deployments should use `npm run db:deploy`.

The Prisma graph links users and assets to departments, allotments to assets/departments/optional staff, and audit history to the asset, acting user, and optional old/new departments and staff. Restrictive foreign keys preserve referenced records. PostgreSQL adds a partial unique index so an asset may only have one allotment whose `returnedAt` is null, and a trigger makes `AssetHistory` append-only. Asset codes and department codes are unique.

Authentication endpoints are `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. Login validates credentials, stores a bcrypt password hash comparison, creates a server-side session, and returns identity data while placing a short-lived JWT in an HttpOnly, SameSite=Strict cookie (Secure in production). The middleware verifies signature, issuer, audience, expiry, and active session on protected requests. Logout revokes the session and clears the cookie. `authenticate`, `authorize`, and `requireSelfOrDepartmentScope` are available to protect future routes; authorization must be enforced server-side. No asset-management API is included.

New accounts should be provisioned by a trusted administrative process and store `bcrypt.hash(password, 12)` in `passwordHash`; public registration is intentionally not exposed.

## QR module

Set `PUBLIC_APP_URL` to the public frontend origin (for example `https://assets.example.com`) before creating assets. On asset creation, the API stores a `qrCodeRef` URL of the form `/scan/AST-YYYY-NNNN`; the value is constructed on the server and is not client-controlled. QR PNGs are rendered by the backend `qrcode` library. The authenticated `GET /api/assets/qr-labels` route returns role-scoped labels for printable sheets and `GET /api/assets/:id/qr.png` downloads one PNG. Staff only receive labels for assets currently allotted to them; department heads are scoped to their department; admins can see all.

Anyone can view `/scan/:assetCode`. The public `GET /api/public/assets/:code` endpoint validates the code and returns only name, asset code, category, department name, room, and status. It never serializes the private asset record. The signed-in asset detail route remains protected by the existing session middleware and role scopes, so purchase date, cost, and allotment information are not public.

The scanner at `/scan` loads `html5-qrcode` in the browser and requests the environment-facing camera with `getUserMedia` through that library. Camera access requires HTTPS in deployed environments (localhost is allowed for development). After a camera decode, the browser accepts only a same-origin `/scan/AST-YYYY-NNNN` URL, verifies it against the public API, ignores further callbacks while that lookup is in progress, and navigates to the public page. Invalid links, unknown assets, connection failures, and denied camera permissions have separate messages. The label page at `/qr-labels` offers individual PNG downloads and a browser print sheet.

### QR API flow and manual checks

1. `POST /api/assets` authenticates the user, enforces create permissions, allocates the unique asset code under a database advisory lock, then persists its public QR URL in `qrCodeRef`.
2. `/api/assets/:id/qr.png` or `/api/assets/qr-labels` checks the existing role scope and encodes that URL as a PNG. The label sheet uses print CSS for aligned labels.
3. The device camera decodes that URL; the client validates its format, calls `GET /api/public/assets/:code`, and redirects only when the API confirms the asset exists.
4. The public endpoint responds with an explicit allowlist. The authenticated `GET /api/assets/:id` endpoint remains the route for private details.

With a configured database and a logged-in test account, verify a generated valid label opens its asset, an arbitrary QR payload shows the invalid-link message, a syntactically valid deleted/nonexistent code displays not found, camera denial shows the permission guidance, and scanning a label repeatedly causes only one lookup/navigation. Test camera access on a physical phone over HTTPS; automated builds cannot grant camera permissions or emulate a real camera.
