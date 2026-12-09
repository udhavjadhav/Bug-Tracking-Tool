import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { loginSchema, type LoginInput } from "@frugal/shared-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, Spinner } from "@/components/shared";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { useLogin } from "@/features/auth/hooks";
import { getErrorMessage } from "@/lib/apiClient";

export function LoginPage() {
  const login = useLogin();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const errors = form.formState.errors;

  function fillDemo() {
    form.setValue("email", "demo@frugal.dev");
    form.setValue("password", "Demo1234!");
  }

  return (
    <AuthLayout title="Welcome back" description="Log in to your Frugal account to continue.">
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => login.mutate(values))}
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
        <FormField label="Password" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            {...form.register("password")}
          />
        </FormField>

        {login.isError ? (
          <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {getErrorMessage(login.error)}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? <Spinner /> : null}
          Log in
        </Button>

        <div className="flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={fillDemo}
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Fill demo account
          </button>
          <Link to="/forgot-password" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Forgot password?
          </Link>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          Don’t have an account?{" "}
          <Link to="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
            Sign up
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
