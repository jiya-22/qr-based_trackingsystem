# Architecture

## System overview

4ARKS is an npm-workspaces monorepo with two deployable apps and a shared PostgreSQL database:

- **Frontend** (`frontend/`): Next.js 15 App Router, React 19, TypeScript and Tailwind CSS v4. It calls the REST API with credentialed requests and renders role-aware screens.
- **Backend** (`backend/`): Express 5 and TypeScript REST API mounted under `/api`, with Zod request validation and Prisma as the database access layer.
- **Database**: PostgreSQL, managed through Prisma migrations. It holds users, departments, assets, allotments, append-only asset history and server-side auth sessions.

In development the frontend runs at `http://localhost:3000` and the API at `http://localhost:4000`. The frontend reads `NEXT_PUBLIC_API_URL` (default `http://localhost:4000/api`); Express enables CORS with credentials for `FRONTEND_URL` (default `http://localhost:3000`).

## Repository layout

- `frontend/src/app/`: App Router pages — `/login`, `/`, `/assets`, `/assets/new`, `/assets/[id]`, `/assets/[id]/edit`, `/qr-labels`, `/scan`, `/scan/[code]`, `/allotments`, `/reports`.
- `frontend/src/components/workspace-shell.tsx`: session check, role-gated navigation, no-access state and logout.
- `frontend/src/components/asset-form.tsx`: shared create/edit asset form.
- `frontend/src/lib/api.ts`: fetch helpers, shared types, `ApiRequestError` and file-download helper.
- `backend/src/app.ts`: Express composition and route mounts.
- `backend/src/modules/`: route modules for health, auth, assets, allotments and reports.
- `backend/prisma/`: schema, SQL migrations and repeatable demo seed.
- `docs/`: this architecture note and `WALKTHROUGH_SCRIPT.md`.
- `design/`: visual design references (standalone HTML prototype and importable SVG artboards). These are not a Figma file and not the live UI.

## Frontend routes and access

- **Public:** `/login`, `/scan`, `/scan/[code]`.
- **Signed-in workspace shell:** `/` (dashboard), `/assets`, `/assets/[id]`, `/qr-labels`, `/reports`.
- **Manager-only in the shell (`ADMIN`, `DEPARTMENT_HEAD`):** `/allotments`, `/assets/new`, `/assets/[id]/edit`. The navigation hides Allotments for Staff, and the shell shows a “You don't have access to this page” card for disallowed roles.
- **Session handling:** the shell calls `GET /api/auth/me`. If there is no valid session it shows “Sign in to continue” with a link to `/login?next=...`; after login the app returns to a safe local `next` path or `/`. **Log out** posts to `/api/auth/logout` and returns to `/login`.
- **Dashboard:** `/` loads scoped report totals, recent assets and recent custody activity, then renders role-appropriate shortcuts. Staff do not see the operations shortcut or bulk history link.

The UI hides unavailable controls, but the API remains the enforcement point for role and department scope.

## API surface

All routes below are under `/api`.

| Module | Routes | Notes |
|---|---|---|
| Health | `GET /health` | Public liveness check; does not require a database query. |
| Auth | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /auth/demo-accounts` | Demo-accounts returns labels, roles and emails; demo passwords are public too only when `PUBLIC_DEMO_LOGIN=true`. |
| Public assets | `GET /public/assets/:code` | Field-allowlisted public record; no authentication. |
| Assets | `GET /assets/qr-labels`, `GET /assets/:id/qr.png`, `POST /assets`, `GET /assets`, `GET /assets/:id`, `PUT /assets/:id`, `DELETE /assets/:id` | Authenticated; role/department scoped. |
| Allotments | `POST /allotments/allot`, `POST /allotments/transfer`, `POST /allotments/return`; `GET /allotments/lookups`, `GET /allotments`, `GET /allotments/history` | Authenticated; custody writes are manager-only. |
| Reports | `GET /reports`, `GET /reports/export.csv` | Authenticated; same role scope and filters on both. |

## Authentication and sessions

- There is no public registration. Evaluators are provisioned by the seed; passwords come from private environment values and are stored as bcrypt hashes (seed cost 12).
- Login compares the submitted password with bcrypt, creates an `AuthSession` row, and signs an HS256 JWT containing subject (user id), session id, role and department id. The token expires after 8 hours with issuer `4arks-api` and audience `4arks-client`.
- The JWT is placed in the `4arks_session` cookie: `HttpOnly`, `SameSite=Strict`, `Secure` in production, path `/api`.
- Auth middleware verifies the token and checks that its server-side `AuthSession` still exists and is unexpired, then attaches the user context to the request. Logout deletes the session row and clears the cookie, so revocation takes effect immediately.
- Login demo shortcuts fetch account emails from `/auth/demo-accounts`. When `PUBLIC_DEMO_LOGIN=true`, the endpoint also publishes demo passwords and the shortcuts fill them; otherwise the user must enter a password separately. Enable public demo login only with disposable demo data.

## Data model and invariants

Core Prisma models are `User`, `Department`, `Asset`, `Allotment`, `AssetHistory` and `AuthSession`.

- **Roles:** `ADMIN`, `DEPARTMENT_HEAD`, `STAFF`. A Department Head is tied to one department; Staff and Department Head records reference their department.
- **Asset status:** `AVAILABLE`, `ALLOTTED`, `MAINTENANCE`, `RETIRED`.
- **Asset identity:** `Asset.assetCode` and `Asset.qrCodeRef` are unique. New records receive an `AST-YYYY-NNNN` code and a public `/scan/{assetCode}` QR URL.
- **Referential integrity:** foreign keys are restrictive, so referenced users, departments and assets cannot be removed while records still point at them.
- **One active allotment:** a partial unique index (`Allotment_one_active_per_asset_key` on `assetId WHERE returnedAt IS NULL`) allows at most one open allotment per asset.
- **Append-only history:** the `AssetHistory_immutable` trigger rejects any `UPDATE` or `DELETE` on `AssetHistory` with `AssetHistory records are immutable`.

### Asset behavior

- Asset scope is applied in queries: Admin sees all assets; Department Head sees assets in their department; Staff sees assets with an active allotment assigned to them.
- Only Admin and Department Head can create, edit or delete; Staff requests are rejected with 403. A Department Head can only create for their own department and cannot move an asset to another department.
- Creation runs in a transaction holding `pg_advisory_xact_lock`, which serializes `AST-YYYY-NNNN` sequence allocation across API instances. The service builds and stores the public QR reference at the same time.
- `DELETE` is API-only (no UI button) and returns `409 ASSET_HAS_HISTORY` if the asset has any history or allotment rows.
- Plain asset create/update does not append an `AssetHistory` row. History rows are written by custody operations (and initial seed data).

### Allotment, transfer and return

- Only Admin and Department Head can call the custody endpoints; Department Head scope is limited to their own department and active allotment department.
- Each operation runs in a `Serializable` transaction and locks the asset row with `SELECT ... FOR UPDATE`.
- **Allot** requires no active allotment. **Transfer** and **Return** require an active allotment. Allot/transfer require a `STAFF` user belonging to the selected destination department; return requires no staff member.
- The transaction closes any active allotment for transfer/return, creates a new allotment for allot/transfer, sets the asset's department to the selected department and sets status to `ALLOTTED` when a staff member is assigned or `AVAILABLE` for a return, then writes exactly one `AssetHistory` row with action, previous/new department and staff, actor and timestamp.
- The form's Assignment date (`assignedAt`) is the user-supplied custody start date; the history timestamp records when the operation itself occurred.
- Lookups, current allotments and history are role-scoped: Admin sees all, Department Head sees own-department records, Staff sees their own assignments. The Allotments page itself is restricted in the shell to Admin and Department Head.

## QR labels, public lookup and scanner

- Public label URLs use `PUBLIC_APP_URL` (falling back to `FRONTEND_URL`, then `http://localhost:3000`) followed by `/scan/{assetCode}`. QR PNGs are generated server-side with the `qrcode` library.
- `GET /api/assets/qr-labels` and `GET /api/assets/:id/qr.png` return role-scoped labels and refresh `qrCodeRef` if the configured public base has changed.
- `GET /api/public/assets/:code` validates the code against `/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/` and returns only name, asset code, category, department name, room and status with `Cache-Control: no-store`. Cost, purchase date and custody data never appear there.
- `/scan` uses `html5-qrcode` with the environment-facing camera. A decoded payload must be a same-origin `/scan/{code}` URL; the client then confirms the asset through the public endpoint before navigating to `/scan/{code}`. Invalid links, unknown assets, connection errors and camera-permission problems each show separate messages.
- Camera access requires HTTPS in deployed environments (localhost is allowed for development). There is no manual tag-entry field in the live scanner.

## Reports and CSV export

- `/api/reports` computes a scoped summary (total assets, count by status, and `underRepair` equal to the `MAINTENANCE` count), department rows with per-status counts, and the list of under-repair assets.
- Filters are `departmentId` and `status`. Admin may choose any department; Department Head and Staff are restricted to their own scope (a Department Head requesting another department gets 403, and Staff scope is their active assignments).
- `/api/reports/export.csv` applies the same scope and filters, orders rows by asset code, and returns `asset-report.csv` with columns **Asset Code, Asset Name, Category, Department, Status, Room**. Cells are quoted, formula-triggering prefixes (`=`, `+`, `-`, `@`, tab/CR) are neutralized with a leading apostrophe, and the response is UTF-8 with a BOM and CRLF line endings.
- The live Reports page provides cards, bar rows, a department-status table, an under-repair table and CSV export. It does not include PDF export, date-range filters or the extra design-reference metrics.

## Design references and documentation

- `docs/WALKTHROUGH_SCRIPT.md` is the 5–8 minute recording script, aligned to the live routes and seed data.
- `design/prototype.html` and `design/figma-import/*.svg` are standalone visual references with a different sidebar shell and some concept-only fields/screens. No Figma integration was available, so no Figma file or share URL exists. QR patterns in the SVGs are illustrative and non-scannable.
- `README.md` covers setup, database configuration, seeding, demo accounts and the QR module. `design/README.md` and `design/figma-import/README.md` document design tokens, import steps and the differences between the references and the live app.
