import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/shared";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { useResendVerification, useVerifyEmail } from "@/features/auth/hooks";
import { getErrorMessage } from "@/lib/apiClient";
import { useAuthStore } from "@/stores/authStore";

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const verify = useVerifyEmail();
  const resend = useResendVerification();
  const accessToken = useAuthStore((s) => s.accessToken);
  const startedRef = useRef(false);
  const [devToken, setDevToken] = useState<string | null>(null);

  useEffect(() => {
    if (!token || startedRef.current) return;
    startedRef.current = true;
    verify.mutate(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const isPending = Boolean(token) && verify.isPending;
  const isSuccess = verify.isSuccess;
  const isError = verify.isError || !token;

  return (
    <AuthLayout title="Verify your email" description="Confirming your email address…">
      <div className="space-y-4 text-center">
        {isPending ? (
          <>
            <Spinner className="mx-auto size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Verifying your email, one moment…</p>
          </>
        ) : isSuccess ? (
          <>
            <CheckCircle2 className="mx-auto size-8 text-emerald-600" />
            <p className="text-sm text-muted-foreground">
              Your email has been verified successfully.
            </p>
            <Button asChild className="w-full">
              <Link to={accessToken ? "/" : "/login"}>
                {accessToken ? "Go to dashboard" : "Go to log in"}
              </Link>
            </Button>
          </>
        ) : isError ? (
          <>
            <AlertCircle className="mx-auto size-8 text-destructive" />
            <p className="text-sm text-muted-foreground">
              {token
                ? getErrorMessage(verify.error)
                : "This page needs a verification token. Open the link from your email."}
            </p>
            {accessToken ? (
              <>
                <Button
                  className="w-full"
                  disabled={resend.isPending}
                  onClick={() =>
                    resend.mutate(undefined, {
                      onSuccess: (data) => {
                        if (data.devVerificationToken) setDevToken(data.devVerificationToken);
                      },
                    })
                  }
                >
                  {resend.isPending ? <Spinner /> : null}
                  Resend verification email
                </Button>
                {devToken ? (
                  <Button asChild variant="outline" className="w-full">
                    <Link to={`/verify-email?token=${devToken}`}>Verify email (dev link)</Link>
                  </Button>
                ) : null}
                {resend.isSuccess && !devToken ? (
                  <p className="text-sm text-muted-foreground">Verification email sent.</p>
                ) : null}
              </>
            ) : (
              <Button asChild variant="outline" className="w-full">
                <Link to="/login">Back to log in</Link>
              </Button>
            )}
          </>
        ) : null}
      </div>
    </AuthLayout>
  );
}
