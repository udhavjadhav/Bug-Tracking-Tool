const ok = { description: "Success" };
const created = { description: "Created" };
const badRequest = { description: "Validation failed (422) or invalid transition (400)" };
const unauthorized = { description: "Missing or invalid access token" };
const forbidden = { description: "Insufficient permissions" };
const notFound = { description: "Resource not found" };

export const openapiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Frugal API",
    version: "1.0.0",
    description:
      "Jira-inspired project management API. All responses use the envelope { success, data, message? } / { success: false, message, errors? }. IDs serialize as string `id`.",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/health": {
      get: { summary: "Health check (also at /health)", security: [], responses: { 200: ok } },
    },
    "/auth/register": {
      post: {
        summary: "Register (creates a default workspace)",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "email", "password"],
                properties: {
                  name: { type: "string" },
                  email: { type: "string", format: "email" },
                  password: { type: "string", minLength: 8 },
                },
              },
            },
          },
        },
        responses: { 201: created, 400: badRequest, 409: { description: "Email already registered" } },
      },
    },
    "/auth/login": {
      post: {
        summary: "Login (returns access + refresh tokens)",
        security: [],
        responses: { 200: ok, 401: unauthorized },
      },
    },
    "/auth/refresh": {
      post: {
        summary: "Rotate refresh token (returns a new token pair)",
        security: [],
        responses: { 200: ok, 401: unauthorized },
      },
    },
    "/auth/logout": {
      post: { summary: "Revoke the presented refresh token", security: [], responses: { 200: ok } },
    },
    "/auth/forgot-password": {
      post: { summary: "Request a password reset email", security: [], responses: { 200: ok } },
    },
    "/auth/reset-password": {
      post: { summary: "Reset password with a single-use token", security: [], responses: { 200: ok, 400: badRequest } },
    },
    "/auth/verify-email": {
      post: { summary: "Verify email with a single-use token", security: [], responses: { 200: ok, 400: badRequest } },
    },
    "/auth/resend-verification": {
      post: { summary: "Resend verification email (authenticated)", responses: { 200: ok, 401: unauthorized } },
    },
    "/auth/change-password": {
      post: { summary: "Change password (authenticated)", responses: { 200: ok, 401: unauthorized } },
    },
    "/auth/me": {
      get: { summary: "Current user", responses: { 200: ok, 401: unauthorized } },
    },
    "/users/me": {
      get: { summary: "Current user profile", responses: { 200: ok } },
      patch: { summary: "Update profile (name, avatarUrl)", responses: { 200: ok, 422: badRequest } },
    },
    "/workspaces": {
      get: { summary: "List my workspaces", responses: { 200: ok } },
      post: { summary: "Create workspace", responses: { 201: created, 422: badRequest } },
    },
    "/workspaces/{id}": {
      get: { summary: "Get workspace", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { 200: ok, 403: forbidden, 404: notFound } },
      patch: { summary: "Update workspace (owner/admin)", responses: { 200: ok, 403: forbidden } },
      delete: { summary: "Delete workspace (owner only, cascades)", responses: { 200: ok, 403: forbidden } },
    },
    "/workspaces/{id}/members": {
      get: { summary: "List workspace members", responses: { 200: ok } },
      post: { summary: "Add member by email or userId (owner/admin)", responses: { 201: created, 403: forbidden, 404: notFound, 409: { description: "Already a member" } } },
    },
    "/workspaces/{id}/members/{memberId}": {
      patch: { summary: "Change member role (owner/admin)", responses: { 200: ok, 403: forbidden } },
      delete: { summary: "Remove member (owner/admin)", responses: { 200: ok, 403: forbidden } },
    },
    "/workspaces/{id}/members/{userId}/profile": {
      get: { summary: "Member profile (assigned issues + project assignments)", responses: { 200: ok, 404: notFound } },
    },
    "/workspaces/{id}/invitations": {
      get: { summary: "List invitations (owner/admin)", responses: { 200: ok, 403: forbidden } },
      post: { summary: "Invite by email (owner/admin)", responses: { 201: created, 409: { description: "Pending invitation exists" } } },
    },
    "/invitations/{token}": {
      get: { summary: "Public invitation lookup by token", security: [], responses: { 200: ok, 404: notFound } },
    },
    "/invitations/accept": {
      post: { summary: "Accept invitation (authenticated)", responses: { 200: ok, 400: badRequest } },
    },
    "/invitations/reject": {
      post: { summary: "Reject invitation by token", security: [], responses: { 200: ok } },
    },
    "/projects": {
      get: { summary: "List projects (?workspaceId=)", responses: { 200: ok } },
      post: { summary: "Create project", responses: { 201: created, 409: { description: "Key already exists in workspace" } } },
    },
    "/projects/{id}": {
      get: { summary: "Get project", responses: { 200: ok, 404: notFound } },
      patch: { summary: "Update project (incl. archive via status)", responses: { 200: ok } },
      delete: { summary: "Delete project (owner/admin, cascades)", responses: { 200: ok, 403: forbidden } },
    },
    "/projects/{id}/members": {
      get: { summary: "List project members", responses: { 200: ok } },
      post: { summary: "Add project member", responses: { 201: created, 403: forbidden } },
    },
    "/projects/{id}/labels": {
      get: { summary: "List project labels", responses: { 200: ok } },
      post: { summary: "Create label (upsert by name)", responses: { 201: created } },
    },
    "/boards": {
      get: { summary: "List boards (?projectId=)", responses: { 200: ok } },
      post: { summary: "Create board (default columns if omitted)", responses: { 201: created } },
    },
    "/boards/{id}": {
      get: { summary: "Get board with columns", responses: { 200: ok, 404: notFound } },
      patch: { summary: "Rename board", responses: { 200: ok } },
      delete: { summary: "Delete board (issues are unassigned from it)", responses: { 200: ok } },
    },
    "/boards/{id}/columns": {
      post: { summary: "Create column", responses: { 201: created } },
    },
    "/boards/{id}/columns/reorder": {
      post: { summary: "Reorder columns ({ columnIds })", responses: { 200: ok, 400: badRequest } },
    },
    "/boards/{id}/columns/{columnId}": {
      patch: { summary: "Rename column / change status", responses: { 200: ok } },
      delete: { summary: "Delete column (?targetColumnId= moves its issues)", responses: { 200: ok, 400: badRequest } },
    },
    "/issues": {
      get: {
        summary: "List issues (filters: projectId, boardId, sprintId incl. \"null\" for backlog, parentId, labelId, status, priority, type, assigneeId, search; page/limit)",
        responses: { 200: ok },
      },
      post: { summary: "Create issue (generates PROJ-n key)", responses: { 201: created, 422: badRequest } },
    },
    "/issues/{id}": {
      get: { summary: "Get issue (populated assignee/reporter/labels)", responses: { 200: ok, 404: notFound } },
      patch: { summary: "Update issue fields (activity logged)", responses: { 200: ok } },
      delete: { summary: "Delete issue (cascades subtasks/comments/attachments/links)", responses: { 200: ok } },
    },
    "/issues/{id}/move": {
      post: { summary: "Move issue (status/position/boardId/sprintId; orderedIds renumbers a column)", responses: { 200: ok } },
    },
    "/issues/{id}/watch": {
      post: { summary: "Watch issue", responses: { 200: ok } },
      delete: { summary: "Unwatch issue", responses: { 200: ok } },
    },
    "/issues/{id}/subtasks": {
      get: { summary: "List subtasks", responses: { 200: ok } },
    },
    "/issues/{id}/activity": {
      get: { summary: "Issue activity timeline", responses: { 200: ok } },
    },
    "/issues/{id}/attachments": {
      get: { summary: "List attachments", responses: { 200: ok } },
      post: { summary: "Add attachment (base64 JSON, max 5MB, mime allowlist)", responses: { 201: created, 400: badRequest } },
    },
    "/issues/{id}/attachments/{attachmentId}": {
      delete: { summary: "Delete attachment", responses: { 200: ok, 404: notFound } },
    },
    "/issues/{id}/links": {
      get: { summary: "List issue links (both directions)", responses: { 200: ok } },
      post: { summary: "Link issues (relates/blocks/blocked-by/duplicates)", responses: { 201: created, 400: badRequest, 409: { description: "Link exists" } } },
    },
    "/issues/{id}/links/{linkId}": {
      delete: { summary: "Delete link", responses: { 200: ok, 404: notFound } },
    },
    "/issues/{id}/comments": {
      get: { summary: "List comments", responses: { 200: ok } },
      post: { summary: "Add comment (@[Name] mentions notify members)", responses: { 201: created } },
    },
    "/issues/{id}/comments/{commentId}": {
      patch: { summary: "Edit own comment", responses: { 200: ok, 403: forbidden } },
      delete: { summary: "Delete own comment", responses: { 200: ok, 403: forbidden } },
    },
    "/sprints": {
      get: { summary: "List sprints (?projectId=)", responses: { 200: ok } },
      post: { summary: "Create sprint (planned)", responses: { 201: created } },
    },
    "/sprints/{id}": {
      get: { summary: "Get sprint", responses: { 200: ok, 404: notFound } },
      patch: { summary: "Edit sprint (completed sprints are immutable)", responses: { 200: ok, 400: badRequest } },
      delete: { summary: "Delete sprint (active sprints cannot be deleted)", responses: { 200: ok, 400: badRequest } },
    },
    "/sprints/{id}/start": {
      post: { summary: "Start sprint (planned only; one active per project)", responses: { 200: ok, 400: badRequest } },
    },
    "/sprints/{id}/complete": {
      post: { summary: "Complete sprint (optionally moves incomplete issues to backlog)", responses: { 200: ok, 400: badRequest } },
    },
    "/sprints/{id}/report": {
      get: { summary: "Sprint report (burndown, velocity, by-status)", responses: { 200: ok, 404: notFound } },
    },
    "/notifications": {
      get: { summary: "List my notifications (?limit=)", responses: { 200: ok } },
    },
    "/notifications/read-all": {
      patch: { summary: "Mark all notifications read", responses: { 200: ok } },
    },
    "/notifications/{id}/read": {
      patch: { summary: "Mark notification read", responses: { 200: ok, 404: notFound } },
    },
    "/notifications/{id}/unread": {
      patch: { summary: "Mark notification unread", responses: { 200: ok, 404: notFound } },
    },
    "/reports/overview": {
      get: { summary: "Overview report (?projectId= optional): totals, by-status/priority, overdue, my open, recent", responses: { 200: ok } },
    },
    "/settings": {
      get: { summary: "My notification/theme preferences", responses: { 200: ok } },
      patch: { summary: "Update preferences", responses: { 200: ok } },
    },
  },
};
