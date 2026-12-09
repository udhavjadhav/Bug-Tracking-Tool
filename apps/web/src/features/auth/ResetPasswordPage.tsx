import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CheckCircle2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, Spinner } from "@/components/shared";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { useResetPassword } from "@/features/auth/hooks";
import { getErrorMessage } from "@/lib/apiClient";

const resetFormSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });

type ResetFormValues = z.infer<typeof resetFormSchema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const reset = useResetPassword();
  const [done, setDone] = useState(false);
  const form = useForm<ResetFormValues>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { password: "", confirm: "" },
  });
  const errors = form.formState.errors;

  if (!token) {
    return (
      <AuthLayout title="Reset password" description="This page needs a valid reset link.">
        <div className="space-y-4 text-center">
          <p className="text-sm text-muted-foreground">
            The reset link is missing its token. Request a new password reset email to continue.
          </p>
          <Button asChild className="w-full">
            <Link to="/forgot-password">Request a new link</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout title="Password updated" description="Your password has been reset.">
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto size-8 text-emerald-600" />
          <p className="text-sm text-muted-foreground">
            You can now log in with your new password. All other sessions have been signed out.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Go to log in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set a new password" description="Choose a strong password you don’t use elsewhere.">
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((values) =>
          reset.mutate(
            { token, password: values.password },
            { onSuccess: () => setDone(true) },
          ),
        )}
        noValidate
      >
        <FormField label="New password" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            autoFocus
            {...form.register("password")}
          />
        </FormField>
        <FormField label="Confirm new password" htmlFor="confirm" error={errors.confirm?.message}>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            {...form.register("confirm")}
          />
        </FormField>

        {reset.isError ? (
          <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {getErrorMessage(reset.error)}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={reset.isPending}>
          {reset.isPending ? <Spinner /> : null}
          Reset password
        </Button>
      </form>
    </AuthLayout>
  );
}
