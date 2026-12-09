import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { PublicRoute, ProtectedRoute } from "@/routes/guards";
import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";
import { InvitePage } from "@/features/auth/InvitePage";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { ResetPasswordPage } from "@/features/auth/ResetPasswordPage";
import { VerifyEmailPage } from "@/features/auth/VerifyEmailPage";
import * as React from "react";
import { Spinner } from "@/components/shared";

const DashboardPage = React.lazy(() =>
  import("@/features/dashboard/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const ProjectOverviewPage = React.lazy(() =>
  import("@/features/projects/ProjectOverviewPage").then((m) => ({
    default: m.ProjectOverviewPage,
  })),
);
const ProjectsPage = React.lazy(() =>
  import("@/features/projects/ProjectsPage").then((m) => ({ default: m.ProjectsPage })),
);
const SettingsPage = React.lazy(() =>
  import("@/features/settings/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
const TeamsPage = React.lazy(() =>
  import("@/features/teams/TeamsPage").then((m) => ({ default: m.TeamsPage })),
);
const BoardsPage = React.lazy(() =>
  import("@/features/boards/BoardsPage").then((m) => ({ default: m.BoardsPage })),
);
const IssuesPage = React.lazy(() =>
  import("@/features/issues/IssuesPage").then((m) => ({ default: m.IssuesPage })),
);
const IssueDetailPage = React.lazy(() =>
  import("@/features/issues/IssueDetailPage").then((m) => ({ default: m.IssueDetailPage })),
);
const BacklogPage = React.lazy(() =>
  import("@/features/backlog/BacklogPage").then((m) => ({ default: m.BacklogPage })),
);
const SprintsPage = React.lazy(() =>
  import("@/features/sprints/SprintsPage").then((m) => ({ default: m.SprintsPage })),
);
const ReportsPage = React.lazy(() =>
  import("@/features/reports/ReportsPage").then((m) => ({ default: m.ReportsPage })),
);
const NotificationsPage = React.lazy(() =>
  import("@/features/notifications/NotificationsPage").then((m) => ({
    default: m.NotificationsPage,
  })),
);
const CalendarPage = React.lazy(() =>
  import("@/features/calendar/CalendarPage").then((m) => ({ default: m.CalendarPage })),
);
const TimelinePage = React.lazy(() =>
  import("@/features/timeline/TimelinePage").then((m) => ({ default: m.TimelinePage })),
);

export function App() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <Spinner className="size-6 text-muted-foreground" />
        </div>
      }
    >
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
        </Route>

        {/* Invitation acceptance must work for logged-in users too, so it lives outside PublicRoute. */}
        <Route path="/invite/:token" element={<InvitePage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:id" element={<ProjectOverviewPage />} />
            <Route path="/teams" element={<TeamsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/boards" element={<BoardsPage />} />
            <Route path="/issues" element={<IssuesPage />} />
            <Route path="/issues/:id" element={<IssueDetailPage />} />
            <Route path="/sprints" element={<SprintsPage />} />
            <Route path="/backlog" element={<BacklogPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/timeline" element={<TimelinePage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </React.Suspense>
  );
}
