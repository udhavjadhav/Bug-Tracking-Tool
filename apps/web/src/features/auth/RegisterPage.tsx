import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CheckCircle2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { registerSchema, type RegisterInput } from "@frugal/shared-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, Spinner } from "@/components/shared";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { useRegister } from "@/features/auth/hooks";
import { getErrorMessage } from "@/lib/apiClient";

export function RegisterPage() {
  const register = useRegister();
  const navigate = useNavigate();
  const [devToken, setDevToken] = useState<string | null>(null);
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const errors = form.formState.errors;

  if (devToken) {
    return (
      <AuthLayout title="Verify your email" description="Your account was created successfully.">
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto size-8 text-emerald-600" />
          <p className="text-sm text-muted-foreground">
            We sent a verification link to your email address. In development mode you can use
            the direct link below:
          </p>
          <Button asChild className="w-full">
            <Link to={`/verify-email?token=${devToken}`}>Verify email (dev link)</Link>
          </Button>
          <Button variant="outline" className="w-full" onClick={() => navigate("/", { replace: true })}>
            Continue to dashboard
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" description="Start managing projects with your team.">
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((values) =>
          register.mutate(values, {
            onSuccess: (data) => {
              if (data.devVerificationToken) {
                setDevToken(data.devVerificationToken);
              } else {
                navigate("/", { replace: true });
              }
            },
          }),
        )}
        noValidate
      >
        <FormField label="Full name" htmlFor="name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" placeholder="Ada Lovelace" autoFocus {...form.register("name")} />
        </FormField>
        <FormField label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            {...form.register("email")}
          />
        </FormField>
        <FormField
          label="Password"
          htmlFor="password"
          error={errors.password?.message}
          hint="At least 8 characters."
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            {...form.register("password")}
          />
        </FormField>

        {register.isError ? (
          <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {getErrorMessage(register.error)}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={register.isPending}>
          {register.isPending ? <Spinner /> : null}
          Create account
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
