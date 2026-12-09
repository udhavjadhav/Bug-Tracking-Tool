# @frugal/api

Express + Mongoose + Socket.IO backend for Frugal. Base path: `/api/v1`.
All responses use the envelope `{ success, data, message? }` / `{ success: false, message, errors? }`,
and IDs serialize as string `id` (no `_id`).

## Run

```bash
cp .env.example .env   # adjust MONGO_URI / JWT_SECRET / CLIENT_URL
npm run dev            # tsx watch src/index.ts  (http://localhost:4000)
npm run seed           # idempotent demo data: demo@frugal.dev / Demo1234!
npm run typecheck
npm run build && npm start
```

Health: `GET /health` and `GET /api/v1/health`. The server listens even if
MongoDB is unreachable; `/health` then reports `db: "disconnected"`.

## Auth

`POST /auth/register` (creates a default "My Workspace" + owner membership + settings),
`POST /auth/login`, `POST /auth/refresh` (stateless: send `refreshToken`/`accessToken`/`token`
in the body or the Bearer header; a fresh access token is issued), `POST /auth/logout`,
`GET /auth/me`. Send the token as `Authorization: Bearer <token>`.

## Endpoints (all under /api/v1, auth required unless noted)

- Users: `GET /users/me`, `PATCH /users/me`
- Workspaces: `GET /workspaces`, `POST /workspaces`, `GET /workspaces/:id`, `PATCH /workspaces/:id` (owner/admin)
- Members: `GET|POST /workspaces/:id/members`, `GET /workspaces/:id/members/:userId` (profile),
  `PATCH|DELETE /workspaces/:id/members/:memberId`
- Projects: `GET /projects?workspaceId=`, `POST /projects`, `GET|PATCH /projects/:id`, `DELETE /projects/:id` (archives)
- Boards: `GET /boards?projectId=`, `POST /boards`, `GET|PATCH|DELETE /boards/:id`
- Board columns: `POST /boards/:id/columns`, `PATCH /boards/:id/columns/:columnId`,
  `DELETE /boards/:id/columns/:columnId?targetColumnId=`, `POST /boards/:id/columns/reorder`
- Labels: `GET|POST /projects/:id/labels`, `DELETE /projects/:id/labels/:labelId`
- Issues: `GET /issues?projectId=&boardId=&sprintId=&parentId=&labelId=&status=&priority=&type=&assigneeId=&search=&page=&limit=`,
  `POST /issues`, `GET|PATCH|DELETE /issues/:id`, `POST /issues/:id/move` (accepts `orderedIds` to renumber a column),
  `POST|DELETE /issues/:id/watch`, `GET /issues/:id/subtasks`, `GET /issues/:id/activity`
- Attachments: `GET|POST /issues/:id/attachments` (base64 JSON upload, max 5MB), `DELETE /issues/:id/attachments/:attachmentId`
- Issue links: `GET|POST /issues/:id/links`, `DELETE /issues/:id/links/:linkId`
- Comments: `GET|POST /issues/:id/comments`, `PATCH|DELETE /issues/:id/comments/:commentId` (author only;
  `@[Display Name]` mentions notify matching workspace members)
- Sprints: `GET /sprints?projectId=`, `POST /sprints`, `GET|PATCH|DELETE /sprints/:id`,
  `POST /sprints/:id/start`, `POST /sprints/:id/complete`, `GET /sprints/:id/report` (burndown/velocity)
- Notifications: `GET /notifications?limit=`, `PATCH /notifications/read-all`,
  `PATCH /notifications/:id/read`, `PATCH /notifications/:id/unread`
- Reports: `GET /reports/overview?projectId=` (projectId optional)
- Settings: `GET /settings`, `PATCH /settings`

## Realtime (Socket.IO)

Handshake auth: `io(url, { auth: { token } })`. Rooms: `user:<id>` (auto-joined) and
`workspace:<id>` (join via `workspace:join` event; membership checked server-side).
Events emitted: `notification:created` to the target user's room.
