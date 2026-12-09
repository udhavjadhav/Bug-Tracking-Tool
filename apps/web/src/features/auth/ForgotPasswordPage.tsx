import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { MailCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@frugal/shared-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, Spinner } from "@/components/shared";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { useForgotPassword } from "@/features/auth/hooks";
import { getErrorMessage } from "@/lib/apiClient";

export function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const [devToken, setDevToken] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState("");
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const errors = form.formState.errors;

  if (forgot.isSuccess) {
    return (
      <AuthLayout title="Check your email" description="Password reset requested.">
        <div className="space-y-4 text-center">
          <MailCheck className="mx-auto size-8 text-emerald-600" />
          <p className="text-sm text-muted-foreground">
            If an account exists for <span className="font-medium text-foreground">{sentEmail}</span>,
            you will receive an email with a link to reset your password.
          </p>
          {devToken ? (
            <Button asChild variant="outline" className="w-full">
              <Link to={`/reset-password?token=${devToken}&email=${encodeURIComponent(sentEmail)}`}>
                Reset password (dev link)
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="ghost" className="w-full">
            <Link to="/login">Back to log in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot password" description="Enter your email and we’ll send you a reset link.">
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((values) =>
          forgot.mutate(values, {
            onSuccess: (data) => {
              setSentEmail(values.email);
              if (data.devResetToken) setDevToken(data.devResetToken);
            },
          }),
        )}
        noValidate
      >
        <FormField label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            autoFocus
            {...form.register("email")}
          />
        </FormField>

        {forgot.isError ? (
          <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {getErrorMessage(forgot.error)}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={forgot.isPending}>
          {forgot.isPending ? <Spinner /> : null}
          Send reset link
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Remembered it?{" "}
          <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            Back to log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
