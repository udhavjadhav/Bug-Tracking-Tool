import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import type { User, UserSettings, Workspace } from "@frugal/shared-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog, FormField, PageHeader, Spinner } from "@/components/shared";
import { useWorkspaces } from "@/components/layout/WorkspaceSwitcher";
import { useChangePassword, useResendVerification } from "@/features/auth/hooks";
import { deleteData, getData, getErrorMessage, patchData } from "@/lib/apiClient";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "New password must be at least 8 characters"),
    confirm: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });

type ChangePasswordForm = z.infer<typeof changePasswordFormSchema>;

function applyTheme(theme: UserSettings["theme"]) {
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else if (theme === "light") {
    root.classList.remove("dark");
  } else {
    root.classList.toggle("dark", window.matchMedia("(prefers-color-scheme: dark)").matches);
  }
}

export function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const workspaceId = useUiStore((s) => s.workspaceId);
  const setWorkspaceId = useUiStore((s) => s.setWorkspaceId);
  const { data: workspaces = [] } = useWorkspaces();
  const activeWorkspace = workspaces.find((w) => w.id === workspaceId);
  const isWorkspaceOwner = Boolean(activeWorkspace && user && activeWorkspace.ownerId === user.id);

  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null);
  const [deleteWorkspaceOpen, setDeleteWorkspaceOpen] = useState(false);

  /* ----- Profile ----- */
  const profileForm = useForm<{ name: string; avatarUrl: string }>({
    defaultValues: { name: user?.name ?? "", avatarUrl: user?.avatarUrl ?? "" },
  });
  useEffect(() => {
    if (user) profileForm.reset({ name: user.name, avatarUrl: user.avatarUrl ?? "" });
  }, [user?.id, profileForm]);

  const saveProfile = useMutation({
    mutationFn: (values: { name: string; avatarUrl: string }) =>
      patchData<User>("/users/me", { name: values.name, avatarUrl: values.avatarUrl || "" }),
    onSuccess: (updated) => {
      setUser(updated);
      setProfileNotice("Profile saved.");
    },
  });

  /* ----- Security ----- */
  const resendVerification = useResendVerification();
  const changePassword = useChangePassword();
  const passwordForm = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirm: "" },
  });

  /* ----- Preferences ----- */
  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: () => getData<UserSettings>("/settings"),
  });
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);
  const [theme, setTheme] = useState<UserSettings["theme"]>("light");

  useEffect(() => {
    const settings = settingsQuery.data;
    if (!settings) return;
    setEmailNotifications(settings.emailNotifications);
    setPushNotifications(settings.pushNotifications);
    setWeeklyDigest(settings.weeklyDigest);
    setTheme(settings.theme);
  }, [settingsQuery.data]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const savePreferences = useMutation({
    mutationFn: () =>
      patchData<UserSettings>("/settings", {
        emailNotifications,
        pushNotifications,
        weeklyDigest,
        theme,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
      setPrefsNotice("Preferences saved.");
    },
  });

  /* ----- Workspace ----- */
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceDescription, setWorkspaceDescription] = useState("");
  useEffect(() => {
    if (activeWorkspace) {
      setWorkspaceName(activeWorkspace.name);
      setWorkspaceDescription(activeWorkspace.description ?? "");
    }
  }, [activeWorkspace?.id]);

  const saveWorkspace = useMutation({
    mutationFn: () =>
      patchData<Workspace>(`/workspaces/${workspaceId}`, {
        name: workspaceName,
        description: workspaceDescription || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setWorkspaceNotice("Workspace saved.");
    },
  });

  const deleteWorkspace = useMutation({
    mutationFn: () => deleteData<{ id: string }>(`/workspaces/${workspaceId}`),
    onSuccess: () => {
      setWorkspaceId(null);
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      setDeleteWorkspaceOpen(false);
      navigate("/", { replace: true });
    },
  });

  const verified = Boolean(user?.emailVerifiedAt);

  return (
    <div className="p-4 md:p-6">
      <PageHeader title="Settings" description="Manage your profile, security and workspace." />

      <div className="max-w-3xl space-y-4">
        {/* Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Profile</CardTitle>
            <CardDescription>Your name and avatar are shown across the workspace.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={profileForm.handleSubmit((values) => {
                setProfileNotice(null);
                saveProfile.mutate(values);
              })}
              noValidate
            >
              <FormField label="Full name" htmlFor="settings-name" error={profileForm.formState.errors.name?.message}>
                <Input id="settings-name" {...profileForm.register("name", { required: "Name is required" })} />
              </FormField>
              <FormField label="Email">
                <Input value={user?.email ?? ""} disabled readOnly />
              </FormField>
              <FormField label="Avatar URL (optional)" htmlFor="settings-avatar">
                <Input id="settings-avatar" placeholder="https://…" {...profileForm.register("avatarUrl")} />
              </FormField>
              {saveProfile.isError ? (
                <p className="text-sm text-destructive">{getErrorMessage(saveProfile.error)}</p>
              ) : null}
              {profileNotice ? <p className="text-sm text-emerald-600">{profileNotice}</p> : null}
              <Button type="submit" size="sm" disabled={saveProfile.isPending}>
                {saveProfile.isPending ? <Spinner /> : null}
                Save profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Security */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Security</CardTitle>
            <CardDescription>Email verification and password management.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Email verification</p>
                <p className="text-sm text-muted-foreground">
                  {verified ? "Your email address is verified." : "Verify your email to secure your account."}
                </p>
              </div>
              {verified ? (
                <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                  Verified
                </Badge>
              ) : (
                <div className="flex items-center gap-2">
                  <Badge variant="outline">Not verified</Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={resendVerification.isPending}
                    onClick={() =>
                      resendVerification.mutate(undefined, {
                        onSuccess: (data) => {
                          if (data.devVerificationToken) setDevVerifyToken(data.devVerificationToken);
                        },
                      })
                    }
                  >
                    {resendVerification.isPending ? <Spinner /> : null}
                    Resend email
                  </Button>
                </div>
              )}
            </div>
            {devVerifyToken ? (
              <Button asChild variant="outline" size="sm">
                <Link to={`/verify-email?token=${devVerifyToken}`}>Verify email (dev link)</Link>
              </Button>
            ) : null}
            {resendVerification.isSuccess && !devVerifyToken ? (
              <p className="text-sm text-muted-foreground">Verification email sent.</p>
            ) : null}
            {resendVerification.isError ? (
              <p className="text-sm text-destructive">{getErrorMessage(resendVerification.error)}</p>
            ) : null}

            <form
              className="space-y-4 border-t pt-4"
              onSubmit={passwordForm.handleSubmit((values) => {
                setPasswordNotice(null);
                changePassword.mutate(
                  { currentPassword: values.currentPassword, newPassword: values.newPassword },
                  {
                    onSuccess: () => {
                      passwordForm.reset();
                      setPasswordNotice("Password changed. Other sessions have been signed out.");
                    },
                  },
                );
              })}
              noValidate
            >
              <p className="text-sm font-medium">Change password</p>
              <FormField
                label="Current password"
                htmlFor="current-password"
                error={passwordForm.formState.errors.currentPassword?.message}
              >
                <Input id="current-password" type="password" autoComplete="current-password" {...passwordForm.register("currentPassword")} />
              </FormField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="New password"
                  htmlFor="new-password"
                  error={passwordForm.formState.errors.newPassword?.message}
                >
                  <Input id="new-password" type="password" autoComplete="new-password" {...passwordForm.register("newPassword")} />
                </FormField>
                <FormField
                  label="Confirm new password"
                  htmlFor="confirm-password"
                  error={passwordForm.formState.errors.confirm?.message}
                >
                  <Input id="confirm-password" type="password" autoComplete="new-password" {...passwordForm.register("confirm")} />
                </FormField>
              </div>
              {changePassword.isError ? (
                <p className="text-sm text-destructive">{getErrorMessage(changePassword.error)}</p>
              ) : null}
              {passwordNotice ? <p className="text-sm text-emerald-600">{passwordNotice}</p> : null}
              <Button type="submit" size="sm" disabled={changePassword.isPending}>
                {changePassword.isPending ? <Spinner /> : null}
                Change password
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Preferences</CardTitle>
            <CardDescription>Notifications and appearance.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {settingsQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading preferences…</p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Email notifications</p>
                    <p className="text-sm text-muted-foreground">Receive updates by email.</p>
                  </div>
                  <Switch checked={emailNotifications} onCheckedChange={setEmailNotifications} />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Push notifications</p>
                    <p className="text-sm text-muted-foreground">Real-time in-app alerts.</p>
                  </div>
                  <Switch checked={pushNotifications} onCheckedChange={setPushNotifications} />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Weekly digest</p>
                    <p className="text-sm text-muted-foreground">A weekly summary of activity.</p>
                  </div>
                  <Switch checked={weeklyDigest} onCheckedChange={setWeeklyDigest} />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Theme</p>
                    <p className="text-sm text-muted-foreground">Light, dark, or follow your system.</p>
                  </div>
                  <Select value={theme} onValueChange={(v) => setTheme(v as UserSettings["theme"])}>
                    <SelectTrigger className="w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="dark">Dark</SelectItem>
                      <SelectItem value="system">System</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {savePreferences.isError ? (
                  <p className="text-sm text-destructive">{getErrorMessage(savePreferences.error)}</p>
                ) : null}
                {prefsNotice ? <p className="text-sm text-emerald-600">{prefsNotice}</p> : null}
                <Button size="sm" disabled={savePreferences.isPending} onClick={() => { setPrefsNotice(null); savePreferences.mutate(); }}>
                  {savePreferences.isPending ? <Spinner /> : null}
                  Save preferences
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Workspace */}
        {activeWorkspace ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Workspace settings</CardTitle>
              <CardDescription>
                {activeWorkspace.name}
                {isWorkspaceOwner ? " · You are the owner" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField label="Workspace name">
                <Input value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} disabled={!isWorkspaceOwner} />
              </FormField>
              <FormField label="Description (optional)">
                <Input
                  value={workspaceDescription}
                  onChange={(e) => setWorkspaceDescription(e.target.value)}
                  disabled={!isWorkspaceOwner}
                />
              </FormField>
              {saveWorkspace.isError ? (
                <p className="text-sm text-destructive">{getErrorMessage(saveWorkspace.error)}</p>
              ) : null}
              {workspaceNotice ? <p className="text-sm text-emerald-600">{workspaceNotice}</p> : null}
              {isWorkspaceOwner ? (
                <Button size="sm" disabled={saveWorkspace.isPending || !workspaceName.trim()} onClick={() => { setWorkspaceNotice(null); saveWorkspace.mutate(); }}>
                  {saveWorkspace.isPending ? <Spinner /> : null}
                  Save workspace
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">Only the workspace owner can change these settings.</p>
              )}

              {isWorkspaceOwner ? (
                <div className="space-y-2 border-t border-destructive/20 pt-4">
                  <p className="text-sm font-medium text-destructive">Danger zone</p>
                  <p className="text-sm text-muted-foreground">
                    Deleting a workspace permanently removes its projects, boards and issues.
                  </p>
                  <Button variant="destructive" size="sm" onClick={() => setDeleteWorkspaceOpen(true)}>
                    Delete workspace
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <ConfirmDialog
        open={deleteWorkspaceOpen}
        onOpenChange={setDeleteWorkspaceOpen}
        title="Delete workspace"
        description={`Delete "${activeWorkspace?.name ?? "this workspace"}" permanently? This cannot be undone.`}
        confirmLabel="Delete workspace"
        loading={deleteWorkspace.isPending}
        onConfirm={async () => {
          await deleteWorkspace.mutateAsync();
        }}
      />
    </div>
  );
}
