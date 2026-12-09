# Frugal — Project Management

A Jira-inspired project management application: React web app, Express API,
MongoDB, and shared TypeScript packages in an npm-workspaces monorepo.

## 1. Architecture overview

```
Browser (React SPA) ──REST (JWT Bearer)──▶ Express API ──▶ MongoDB (Mongoose)
        ▲                                      │
        └────────── Socket.IO (realtime) ──────┘
```

- **Frontend** (`apps/web`): React 19 + Vite + TypeScript + Tailwind CSS v4
  (shadcn-style design system, Inter, light theme with dark-mode support).
  Server state via TanStack React Query; client/UI state via Zustand;
  forms via React Hook Form + Zod; drag-and-drop via dnd-kit; charts via Recharts.
  Routes are code-split with `React.lazy`.
- **Backend** (`apps/api`): Node 22 + Express 4 + TypeScript, layered per module
  (model → repository → service → controller → routes). JWT access tokens +
  rotating refresh tokens (hashed at rest), bcrypt password hashing, Zod
  validation (shared schemas), Helmet, CORS, rate limiting, Socket.IO rooms.
- **Shared packages**: `@frugal/shared-types` (domain types/constants) and
  `@frugal/shared-validation` (Zod schemas + inferred types) used by both apps.

## 2. Project structure

```
.
├── apps/
│   ├── api/                  # @frugal/api — Express + Mongoose + Socket.IO (port 4000)
│   │   ├── Dockerfile
│   │   ├── src/
│   │   │   ├── config/       # env (zod-validated), db, socket
│   │   │   ├── middleware/   # auth, validate, errorHandler
│   │   │   ├── modules/      # auth, users, workspaces, members, invitations,
│   │   │   │                 # projects, projectMembers, boards (+columns), labels,
│   │   │   │                 # issues (+comments/attachments/activity/links),
│   │   │   │                 # sprints, notifications, reports, settings
│   │   │   ├── docs/         # OpenAPI spec (Swagger UI at /api/docs)
│   │   │   ├── routes/       # router mount + /health
│   │   │   ├── utils/        # ApiError, tokens, mappers, access, notify, activity
│   │   │   └── scripts/      # seed.ts
│   │   └── tests/            # integration test (in-memory MongoDB)
│   └── web/                  # @frugal/web — React + Vite (port 5173)
│       ├── Dockerfile        # multi-stage build → nginx
│       ├── nginx.conf        # SPA fallback
│       └── src/
│           ├── components/   # ui (shadcn-style), shared, layout (shell/search)
│           ├── features/     # auth, dashboard, projects, boards, issues, backlog,
│           │                 # sprints, teams, notifications, reports, calendar, timeline, settings
│           ├── lib/          # apiClient (refresh interceptor), queryClient, socket, utils
│           ├── stores/       # auth (persisted), ui
│           └── routes/       # guards
├── packages/
│   ├── shared-types/         # @frugal/shared-types
│   └── shared-validation/    # @frugal/shared-validation
├── docker-compose.yml        # mongo + api + web (production)
├── .env.production.example   # production secrets template
├── tsconfig.base.json / tsconfig.json (solution) / eslint.config.js / .prettierrc
└── package.json              # workspaces root
```

## 3. Implemented modules

| Area              | Highlights                                                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Auth              | Register/login/logout, JWT + rotating refresh tokens, forgot/reset password, email verification, change password, profile                                                                  |
| Workspaces        | CRUD + owner-only delete (cascade), switcher, members, email invitations (accept/reject), roles owner/admin/member/guest                                                                   |
| Projects          | CRUD + archive/delete, key/owner/lead/dates/status, project members                                                                                                                        |
| Boards            | Custom columns (create/rename/delete/reorder), dnd-kit drag-and-drop with optimistic updates + rollback, search/filters/grouping, quick-create                                             |
| Issues            | PROJ-n keys (atomic counter), types/priorities, labels, story points, dates, sprint, parent/subtasks, watchers, links, attachments, comments + @mentions, activity timeline, detail drawer |
| Backlog & sprints | Backlog/sprint sections with drag between them, bulk actions, sprint lifecycle guards (start/complete/edit/delete rules), progress                                                         |
| Reports           | Sprint burndown + velocity (Recharts), by-status/priority charts, completed-vs-pending, overdue list with date filters, project overview                                                   |
| Realtime          | Authenticated Socket.IO workspace/project rooms; issue/comment/sprint/notification events invalidate caches live                                                                           |
| Notifications     | Assignment/comment/mention/status/sprint notifications, read/unread, preferences                                                                                                           |
| Team              | Member listing/roles, workload overview, member profiles (assigned tasks + project assignments)                                                                                            |
| Productivity      | ⌘K command palette (keyboard navigation, recently viewed), saved issue filters, Alt+1…6 shortcuts, `?` help, calendar & timeline/Gantt views                                               |

## 4. API documentation

Interactive Swagger UI: **http://localhost:4000/api/docs** (spec in
`apps/api/src/docs/openapi.ts`). Base path `/api/v1`; all responses use the
envelope `{ success, data, message? }` / `{ success: false, message, errors? }`;
IDs serialize as string `id`. Authenticate with `Authorization: Bearer <accessToken>`.

Key endpoints: `POST /auth/register|login|refresh|logout|forgot-password|reset-password|verify-email`,
`GET|PATCH /users/me`, `CRUD /workspaces` (+`/members`, `/invitations`),
`CRUD /projects` (+`/members`, `/labels`), `CRUD /boards` (+`/columns`, `/columns/reorder`),
`CRUD /issues` (+`/move`, `/watch`, `/subtasks`, `/activity`, `/attachments`, `/links`, `/comments`),
`CRUD /sprints` (+`/start`, `/complete`, `/report`), `GET /reports/overview`,
`GET /notifications` (+`/read`, `/unread`, `/read-all`), `GET|PATCH /settings`, `GET /health`.

## 5. Database schema overview (MongoDB/Mongoose)

- **User** — name, email (unique), passwordHash (select:false), avatarUrl,
  emailVerifiedAt, verification/reset token hashes + expiries
- **RefreshToken** — userId, tokenHash (unique), expiresAt (TTL), revokedAt, userAgent/ip
- **Workspace** — name, slug, description, ownerId
- **WorkspaceMember** — workspaceId + userId (unique), role owner/admin/member/guest/viewer
- **Invitation** — workspaceId, email, role, invitedBy, tokenHash, status, expiresAt
- **Project** — workspaceId, name, key, description, status, ownerId, leadId,
  start/end dates, counter (atomic issue-key sequence)
- **ProjectMember** — projectId + userId (unique), role lead/member/viewer
- **Board / BoardColumn** — projectId/name; columns: boardId, title, status, position
- **Label** — projectId + name (unique), color
- **Issue** — projectId, boardId, sprintId, parentId, issueKey, title, description,
  type, status, priority, assigneeId, reporterId, labels[], watchers[], storyPoints,
  position, start/due dates (compound indexes on project+status, assignee+status, dueDate)
- **Comment / Attachment / Activity / IssueLink** — issue-scoped history, files
  (base64 data URIs, ≤5MB, mime allowlist), field-change audit, typed links
- **Sprint** — projectId, name, goal, status planned/active/completed, dates
- **Notification** — userId, type, title, body, link, isRead (compound index user+read+date)
- **UserSettings** — per-user notification toggles + theme

## 6. Environment configuration

| Variable                                    | Where | Description                                                                      |
| ------------------------------------------- | ----- | -------------------------------------------------------------------------------- |
| `PORT`                                      | api   | API port (default 4000)                                                          |
| `MONGO_URI`                                 | api   | MongoDB connection string                                                        |
| `JWT_SECRET` / `JWT_REFRESH_SECRET`         | api   | **Required in production** (API refuses dev defaults when `NODE_ENV=production`) |
| `JWT_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | api   | Token lifetimes (7d / 30d)                                                       |
| `CLIENT_URL`                                | api   | Web origin for CORS + email links                                                |
| `NODE_ENV`                                  | api   | development/production/test                                                      |
| `VITE_API_URL`                              | web   | API base URL incl. `/api/v1` (build-time)                                        |

Local dev: copy `apps/api/.env.example` → `apps/api/.env` and
`apps/web/.env.example` → `apps/web/.env`. Production: copy
`.env.production.example` → `.env` (see §8).

## 7. Local development

Prerequisites: Node ≥ 20, npm, and MongoDB (Docker or a local install).

```bash
npm run db:up        # MongoDB 7 via Docker (or use your local MongoDB on 27017)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
npm install          # from the root (workspaces)
npm run seed         # demo data: demo@frugal.dev / Demo1234!
npm run dev          # web http://localhost:5173 · api http://localhost:4000 · docs /api/docs
```

Scripts: `dev`, `dev:web`, `dev:api`, `build`, `build:shared`, `typecheck`,
`lint`, `format`, `test` (unit), `test:integration`, `seed`, `db:up`, `db:down`.

> No Docker/MongoDB handy? The API still boots and `/health` reports
> `db: "disconnected"` until MongoDB is reachable.

## 8. Production deployment (Docker Compose)

```bash
cp .env.production.example .env   # set JWT_SECRET + JWT_REFRESH_SECRET (openssl rand -hex 32)
docker compose up -d --build      # mongo + api (4000) + web/nginx (5173)
docker compose exec api node apps/api/dist/index.js  # (already the CMD; seed with:)
docker compose exec api npm run seed   # optional demo data — usually skip in prod
```

- `apps/api/Dockerfile` and `apps/web/Dockerfile` build from the repo root
  context (multi-stage, production-pruned API image with a `HEALTHCHECK`
  against `/health`; web image serves the Vite build via nginx with SPA fallback).
- `VITE_API_URL` is a **build-time** variable: set it to the public API URL
  before building the web image (see `.env.production.example`).
- Put a reverse proxy / TLS terminator in front for real domains; set
  `CLIENT_URL` to your public web origin.
- Logs: API uses morgan (`combined` in production); health check at
  `GET /health` and `GET /api/v1/health`.

## 9. Test results

- **Unit (API)** — `npm run test -w @frugal/api`: 10/10 pass (token sign/verify,
  refresh uniqueness, hashing, slug/pagination utils).
- **Unit (web)** — `npm run test -w @frugal/web`: 5/5 pass (shared component
  render tests + lib utils).
- **Integration** — `npm run test:integration`: 23/23 pass against an in-memory
  MongoDB + real API server (auth + refresh rotation/reuse, RBAC 401s, workspace/
  project/board/issue workflows, sprint guards + report, mentions, notifications,
  member profile, realtime delivery to authorized clients only).
- **Typecheck** (`npm run typecheck`), **production build** (`npm run build`),
  and **lint** (`npm run lint`: 0 errors, 11 benign warnings) all pass.
- Docker images were authored but **not built in the dev environment** (no Docker
  available there) — build them on the target host with the commands in §8.

## 10. Remaining limitations

- **Email delivery** is not wired to a provider: verification/reset/invite links
  are logged and returned as dev tokens (`devVerificationToken`, `devResetToken`,
  `devToken`) when `NODE_ENV=development`. Send real email before production.
- **Attachments** are stored as base64 data URIs in MongoDB (≤5 MB, mime
  allowlist) — fine for this stage; move to object storage (S3 etc.) at scale.
- **Board/backlog lists** load the first 100 issues (with an on-screen notice);
  full virtualization/pagination for very large boards is future work.
- **Burndown** is reconstructed from issue activity (status/sprint changes), so
  it reflects recorded transitions rather than daily snapshots.
- **Frontend tests** cover shared components/utils via server rendering; there is
  no browser E2E harness (Playwright/Cypress) yet.
- Editor note: if your IDE shows spurious TS2307 errors for packages like
  `dotenv`, open the **repo root** folder and restart the TS server — `tsc`
  itself passes (see §9).
#   B u g - T r a c k i n g - T o o l  
 