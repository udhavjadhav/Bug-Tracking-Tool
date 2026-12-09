/**
 * API integration test: boots an in-memory MongoDB + the real API server
 * (via tsx) and exercises auth, workspaces, projects, boards, issues,
 * sprints, comments/mentions, notifications, member profile, and realtime
 * authorization. Run with: npm run test:integration -w @frugal/api
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoMemoryServer } from "mongodb-memory-server";
import { io } from "socket.io-client";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = "http://127.0.0.1:4100/api/v1";
let failures = 0;

function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}`);
  if (!ok) failures += 1;
}

async function api(method, urlPath, { token, body } = {}) {
  const res = await fetch(`${API}${urlPath}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function waitEvent(socket, event, timeoutMs = 5000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

const mongoServer = await MongoMemoryServer.create();
const MONGO_URI = mongoServer.getUri("frugal-integration");
console.log("MongoMemoryServer up:", MONGO_URI);

const apiServer = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
  cwd: apiRoot,
  stdio: ["ignore", "pipe", "pipe"],
  env: {
    ...process.env,
    PORT: "4100",
    MONGO_URI,
    JWT_SECRET: "integration-access-secret",
    JWT_REFRESH_SECRET: "integration-refresh-secret",
    CLIENT_URL: "http://localhost:5173",
    NODE_ENV: "development",
  },
});
apiServer.stderr.on("data", (d) => process.stderr.write(`[api] ${d}`));

let memberSocket = null;
let outsiderSocket = null;

try {
  const seed = spawn(process.execPath, ["--import", "tsx", "src/scripts/seed.ts"], {
    cwd: apiRoot,
    env: { ...process.env, MONGO_URI },
    stdio: "inherit",
  });
  const seedCode = await new Promise((resolve) => seed.on("exit", resolve));
  check("seed exits 0", seedCode === 0, `code=${seedCode}`);

  let health = null;
  for (let i = 0; i < 40 && !health; i++) {
    try {
      const res = await fetch(`${API}/health`);
      if (res.ok) health = await res.json();
    } catch { /* not ready */ }
    if (!health) await new Promise((r) => setTimeout(r, 500));
  }
  check("health db connected", health?.data?.db === "connected");

  // Auth: register + refresh rotation + reuse rejection
  const email = `it${Date.now()}@test.dev`;
  const reg = await api("POST", "/auth/register", { body: { name: "Integration User", email, password: "Smoke1234!" } });
  check("register returns token pair", reg.status === 201 && Boolean(reg.json.data?.accessToken) && Boolean(reg.json.data?.refreshToken), `status=${reg.status}`);
  let accessToken = reg.json.data?.accessToken;
  let refreshToken = reg.json.data?.refreshToken;

  const rotated = await api("POST", "/auth/refresh", { body: { refreshToken } });
  check("refresh rotates", rotated.status === 200 && rotated.json.data?.refreshToken !== refreshToken, `status=${rotated.status}`);
  const reuse = await api("POST", "/auth/refresh", { body: { refreshToken } });
  check("rotated token reuse rejected (401)", reuse.status === 401, `status=${reuse.status}`);

  const relogin = await api("POST", "/auth/login", { body: { email, password: "Smoke1234!" } });
  check("re-login works", relogin.status === 200, `status=${relogin.status}`);
  accessToken = relogin.json.data?.accessToken;
  refreshToken = relogin.json.data?.refreshToken;
  const userId = relogin.json.data?.user?.id;

  const me = await api("GET", "/auth/me", { token: accessToken });
  check("GET /auth/me", me.status === 200 && me.json.data?.email === email, `status=${me.status}`);

  const noAuth = await api("GET", "/workspaces");
  check("unauthenticated request rejected (401)", noAuth.status === 401, `status=${noAuth.status}`);

  // Workspace + project + board
  const workspaces = await api("GET", "/workspaces", { token: accessToken });
  const workspaceId = workspaces.json.data?.[0]?.id;
  check("default workspace created on register", Boolean(workspaceId));

  const project = await api("POST", "/projects", {
    token: accessToken,
    body: { workspaceId, name: "Integration Project", key: "ITP", description: "integration" },
  });
  check("create project", project.status === 201 && project.json.data?.ownerId === userId, `status=${project.status}`);
  const projectId = project.json.data?.id;

  const board = await api("POST", "/boards", { token: accessToken, body: { projectId, name: "Main Board" } });
  check("create board with 5 default columns", board.status === 201 && board.json.data?.columns?.length === 5, `status=${board.status}`);
  const boardId = board.json.data?.id;

  // Issue workflow
  const issue = await api("POST", "/issues", {
    token: accessToken,
    body: { projectId, boardId, title: "Integration issue", type: "task", status: "todo", storyPoints: 2 },
  });
  check("create issue with generated key", issue.status === 201 && issue.json.data?.issueKey === "ITP-1", `status=${issue.status} key=${issue.json.data?.issueKey}`);
  const issueId = issue.json.data?.id;

  const moved = await api("POST", `/issues/${issueId}/move`, {
    token: accessToken,
    body: { status: "in-progress", boardId, position: 0, orderedIds: [issueId] },
  });
  check("move issue persists", moved.status === 200 && moved.json.data?.status === "in-progress", `status=${moved.status}`);

  // Sprint lifecycle guards
  const sprint = await api("POST", "/sprints", { token: accessToken, body: { projectId, name: "IT Sprint" } });
  const sprintId = sprint.json.data?.id;
  const completePlanned = await api("POST", `/sprints/${sprintId}/complete`, { token: accessToken, body: {} });
  check("cannot complete planned sprint (400)", completePlanned.status === 400, `status=${completePlanned.status}`);
  const started = await api("POST", `/sprints/${sprintId}/start`, { token: accessToken });
  check("start sprint", started.status === 200 && started.json.data?.status === "active", `status=${started.status}`);

  await api("PATCH", `/issues/${issueId}`, { token: accessToken, body: { sprintId } });
  await api("POST", `/issues/${issueId}/move`, { token: accessToken, body: { status: "done", orderedIds: [issueId] } });
  const report = await api("GET", `/sprints/${sprintId}/report`, { token: accessToken });
  check(
    "sprint report (velocity + burndown)",
    report.status === 200 && report.json.data?.completedIssues === 1 && report.json.data?.velocity === 2 && Array.isArray(report.json.data?.burndown),
    `status=${report.status} velocity=${report.json.data?.velocity}`,
  );

  // Mentions + notifications
  const user2Reg = await api("POST", "/auth/register", { body: { name: "Integration Two", email: "it2@test.dev", password: "Smoke1234!" } });
  const user2Token = user2Reg.json.data?.accessToken;
  await api("POST", `/workspaces/${workspaceId}/members`, { token: accessToken, body: { email: "it2@test.dev", role: "member" } });
  const comment = await api("POST", `/issues/${issueId}/comments`, { token: accessToken, body: { body: "hi @[Integration Two]" } });
  check("comment created", comment.status === 201, `status=${comment.status}`);
  const user2Notifications = await api("GET", "/notifications?limit=50", { token: user2Token });
  check("mention notification delivered", user2Notifications.json.data?.some((n) => n.type === "mention"), `types=${user2Notifications.json.data?.map((n) => n.type).join(",")}`);

  const firstNotification = user2Notifications.json.data?.find((n) => n.type === "mention");
  if (firstNotification) {
    const unread = await api("PATCH", `/notifications/${firstNotification.id}/unread`, { token: user2Token });
    check("mark notification unread", unread.status === 200 && unread.json.data?.isRead === false, `status=${unread.status}`);
  }

  // Member profile
  const profile = await api("GET", `/workspaces/${workspaceId}/members/${userId}`, { token: accessToken });
  check(
    "member profile",
    profile.status === 200 && profile.json.data?.member?.user?.email === email && Array.isArray(profile.json.data?.projectAssignments),
    `status=${profile.status}`,
  );

  // Realtime authorization
  memberSocket = io("http://127.0.0.1:4100", { auth: { token: accessToken }, transports: ["websocket", "polling"], forceNew: true });
  await new Promise((resolve) => memberSocket.on("connect", resolve));
  memberSocket.emit("workspace:join", workspaceId);
  memberSocket.emit("project:join", projectId);
  await new Promise((r) => setTimeout(r, 400));

  const outsiderReg = await api("POST", "/auth/register", { body: { name: "Outsider", email: "it-outsider@test.dev", password: "Smoke1234!" } });
  outsiderSocket = io("http://127.0.0.1:4100", { auth: { token: outsiderReg.json.data?.accessToken }, transports: ["websocket", "polling"], forceNew: true });
  await new Promise((resolve) => outsiderSocket.on("connect", resolve));
  outsiderSocket.emit("workspace:join", workspaceId);
  outsiderSocket.emit("project:join", projectId);
  await new Promise((r) => setTimeout(r, 400));

  const createdPromise = waitEvent(memberSocket, "issue:created", 5000);
  const outsiderPromise = waitEvent(outsiderSocket, "issue:created", 2500);
  const realtimeIssue = await api("POST", "/issues", {
    token: accessToken,
    body: { projectId, title: "Realtime integration issue", type: "task", status: "todo" },
  });
  check("realtime issue created", realtimeIssue.status === 201, `status=${realtimeIssue.status}`);
  const received = await createdPromise;
  check("member receives issue:created", received?.issue?.id === realtimeIssue.json.data?.id, `key=${received?.issue?.issueKey}`);
  const outsiderReceived = await outsiderPromise;
  check("outsider receives nothing", outsiderReceived === null, `received=${JSON.stringify(outsiderReceived)}`);
} catch (err) {
  console.error("INTEGRATION ERROR", err);
  failures += 1;
} finally {
  memberSocket?.disconnect();
  outsiderSocket?.disconnect();
  apiServer.kill();
  await mongoServer.stop();
  await new Promise((r) => setTimeout(r, 800));
  console.log(failures === 0 ? "\nALL INTEGRATION TESTS PASSED" : `\n${failures} INTEGRATION TEST(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}
