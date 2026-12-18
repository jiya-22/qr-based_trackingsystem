# Architecture

- `frontend/`: Next.js App Router, React and TypeScript UI. Tailwind CSS v4 is configured; shadcn/ui conventions are initialized in `components.json` and `src/lib`.
- `backend/`: Express API, split into app/server composition and feature modules. The health endpoint is `GET /api/health`.
- `backend/prisma/`: PostgreSQL schema and generated Prisma client. No domain models or database calls are enabled yet.
- Root npm workspaces provide shared install and run commands.

The frontend's server-rendered homepage requests the API health endpoint using `NEXT_PUBLIC_API_URL`. Express CORS allows the configured `FRONTEND_URL` origin. The health route remains available without a database connection.
