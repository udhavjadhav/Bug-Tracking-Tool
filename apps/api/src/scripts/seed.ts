import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { uniqueSlug } from "../utils/http";
import { Board } from "../modules/boards/boards.model";
import { BoardColumn } from "../modules/boards/boardColumns.model";
import { Label } from "../modules/labels/label.model";
import { DEFAULT_COLUMNS } from "../modules/boards/boards.service";
import { Comment, Issue } from "../modules/issues/issues.model";
import { WorkspaceMember } from "../modules/members/members.model";
import { Notification } from "../modules/notifications/notifications.model";
import { Project } from "../modules/projects/projects.model";
import { ProjectMember } from "../modules/projectMembers/projectMembers.model";
import { UserSettings } from "../modules/settings/settings.model";
import { Sprint } from "../modules/sprints/sprints.model";
import { User } from "../modules/users/users.model";
import { Workspace } from "../modules/workspaces/workspaces.model";

const ISSUES = [
  {
    title: "Fix login redirect loop",
    type: "bug",
    status: "backlog",
    priority: "high",
    labels: ["auth"],
  },
  {
    title: "Add password reset flow",
    type: "story",
    status: "todo",
    priority: "medium",
    labels: ["auth"],
  },
  {
    title: "Board drag and drop feels laggy",
    type: "bug",
    status: "in-progress",
    priority: "high",
    labels: ["performance"],
  },
  {
    title: "Keyboard shortcuts for issues",
    type: "task",
    status: "in-progress",
    priority: "low",
    labels: ["ux"],
  },
  {
    title: "Review sprint report layout",
    type: "task",
    status: "in-review",
    priority: "medium",
    labels: ["reports"],
  },
  {
    title: "Migrate notifications to sockets",
    type: "task",
    status: "done",
    priority: "medium",
    labels: ["realtime"],
  },
  {
    title: "Write API integration tests",
    type: "task",
    status: "backlog",
    priority: "low",
    labels: ["tests"],
  },
  {
    title: "Dark mode contrast audit",
    type: "task",
    status: "todo",
    priority: "medium",
    labels: ["ux", "a11y"],
  },
];

async function main(): Promise<void> {
  const ok = await connectDB();
  if (!ok || mongoose.connection.readyState !== 1) {
    throw new Error("Cannot connect to MongoDB; aborting seed");
  }

  let user = await User.findOne({ email: "demo@frugal.dev" });
  if (!user) {
    user = await User.create({
      name: "Demo User",
      email: "demo@frugal.dev",
      passwordHash: await bcrypt.hash("Demo1234!", 10),
      emailVerifiedAt: new Date(),
    });
    console.log("[seed] Created demo user");
  }

  let workspace = await Workspace.findOne({ ownerId: user._id, name: "Frugal Demo" });
  if (!workspace) {
    const slug = await uniqueSlug("Frugal Demo", async (s) =>
      Boolean(await Workspace.findOne({ slug: s })),
    );
    workspace = await Workspace.create({
      name: "Frugal Demo",
      slug,
      description: "Demo workspace",
      ownerId: user._id,
    });
    console.log('[seed] Created workspace "Frugal Demo"');
  }

  if (!(await WorkspaceMember.findOne({ workspaceId: workspace._id, userId: user._id }))) {
    await WorkspaceMember.create({ workspaceId: workspace._id, userId: user._id, role: "owner" });
    console.log("[seed] Created owner membership");
  }
  if (!(await UserSettings.findOne({ userId: user._id }))) {
    await UserSettings.create({ userId: user._id });
    console.log("[seed] Created default settings");
  }

  let project = await Project.findOne({ workspaceId: workspace._id, key: "DEMO" });
  if (!project) {
    project = await Project.create({
      workspaceId: workspace._id,
      name: "Frugal Demo Project",
      key: "DEMO",
      description: "Demo project seeded by apps/api",
      status: "active",
      ownerId: user._id,
      leadId: user._id,
    });
    console.log("[seed] Created project DEMO");
  }

  if (!(await ProjectMember.findOne({ projectId: project._id, userId: user._id }))) {
    await ProjectMember.create({ projectId: project._id, userId: user._id, role: "lead" });
    console.log("[seed] Created project membership");
  }

  let board = await Board.findOne({ projectId: project._id, name: "Main Board" });
  if (!board) {
    board = await Board.create({ projectId: project._id, name: "Main Board" });
    console.log("[seed] Created board");
  }
  if ((await BoardColumn.countDocuments({ boardId: board._id })) === 0) {
    await BoardColumn.insertMany(DEFAULT_COLUMNS.map((c) => ({ boardId: board._id, ...c })));
    console.log("[seed] Created board with default columns");
  }

  const labelDefs = [
    { name: "auth", color: "#ef4444" },
    { name: "performance", color: "#f97316" },
    { name: "ux", color: "#8b5cf6" },
    { name: "reports", color: "#06b6d4" },
    { name: "realtime", color: "#3b82f6" },
    { name: "tests", color: "#22c55e" },
    { name: "a11y", color: "#ec4899" },
  ];
  const labelIdByName = new Map<string, string>();
  for (const def of labelDefs) {
    let label = await Label.findOne({ projectId: project._id, name: def.name });
    if (!label) label = await Label.create({ projectId: project._id, ...def });
    labelIdByName.set(def.name, label._id.toString());
  }

  let sprint = await Sprint.findOne({ projectId: project._id, name: "Sprint 1" });
  if (!sprint) {
    const start = new Date();
    const end = new Date(start.getTime() + 14 * 24 * 60 * 60 * 1000);
    sprint = await Sprint.create({
      projectId: project._id,
      name: "Sprint 1",
      goal: "Ship the demo end to end",
      status: "active",
      startDate: start,
      endDate: end,
    });
    console.log("[seed] Created active Sprint 1");
  }

  const positions: Record<string, number> = {};
  let createdIssues = 0;
  for (const [index, def] of ISSUES.entries()) {
    if (await Issue.findOne({ projectId: project._id, title: def.title })) continue;
    const position = positions[def.status] ?? 0;
    positions[def.status] = position + 1;
    await Issue.create({
      projectId: project._id,
      boardId: board._id,
      sprintId: def.status === "done" ? undefined : sprint._id,
      issueKey: `DEMO-${index + 1}`,
      title: def.title,
      description: `${def.title} — seeded demo issue.`,
      type: def.type,
      status: def.status,
      priority: def.priority,
      assigneeId: user._id,
      reporterId: user._id,
      labels: def.labels.map((name) => labelIdByName.get(name)).filter(Boolean),
      watchers: [user._id],
      position,
    });
    createdIssues += 1;
  }
  console.log(
    `[seed] Issues: ${createdIssues} created, ${ISSUES.length - createdIssues} already existed`,
  );
  await Project.updateOne({ _id: project._id }, { $set: { counter: ISSUES.length } });

  const firstIssue = await Issue.findOne({ projectId: project._id, title: ISSUES[0].title });
  if (firstIssue) {
    for (const body of ["Reproduced on the demo board.", "Fix scheduled for Sprint 1."]) {
      if (!(await Comment.findOne({ issueId: firstIssue._id, body }))) {
        await Comment.create({ issueId: firstIssue._id, authorId: user._id, body });
      }
    }
    console.log("[seed] Ensured 2 comments on the first issue");
  }

  if (!(await Notification.findOne({ userId: user._id, title: "Welcome to Frugal" }))) {
    await Notification.create({
      userId: user._id,
      type: "system",
      title: "Welcome to Frugal",
      body: "This workspace was seeded with demo data.",
      link: "/",
    });
    console.log("[seed] Created welcome notification");
  }

  console.log("\n[seed] Done. Demo credentials:");
  console.log("  email:    demo@frugal.dev");
  console.log("  password: Demo1234!");
}

main()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("[seed] Failed:", err);
    await mongoose.disconnect().catch(() => undefined);
    process.exit(1);
  });
