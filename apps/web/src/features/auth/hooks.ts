import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import type { AuthResponse, User } from "@frugal/shared-types";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "@frugal/shared-validation";
import { postData } from "@/lib/apiClient";
import { useAuthStore } from "@/stores/authStore";

export type RegisterResponse = AuthResponse & { devVerificationToken?: string };
export type ForgotResponse = { sent: boolean; devResetToken?: string };
export type ResendResponse = { sent: boolean; devVerificationToken?: string };

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const location = useLocation();

  return useMutation({
    mutationFn: (values: LoginInput) => postData<AuthResponse>("/auth/login", values),
    onSuccess: (data) => {
      setSession(data);
      const from = (location.state as { from?: string } | null)?.from ?? "/";
      navigate(from, { replace: true });
    },
  });
}

export function useRegister() {
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: (values: RegisterInput) => postData<RegisterResponse>("/auth/register", values),
    onSuccess: (data) => {
      setSession(data);
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (values: ForgotPasswordInput) =>
      postData<ForgotResponse>("/auth/forgot-password", values),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (values: ResetPasswordInput) =>
      postData<{ reset: true }>("/auth/reset-password", values),
  });
}

export function useVerifyEmail() {
  const setUser = useAuthStore((s) => s.setUser);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (token: string) => postData<User>("/auth/verify-email", { token }),
    onSuccess: (user) => {
      if (user.id === currentUserId) setUser(user);
      void queryClient.invalidateQueries({ queryKey: ["auth-me"] });
    },
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: () => postData<ResendResponse>("/auth/resend-verification", {}),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (values: ChangePasswordInput) =>
      postData<{ changed: true }>("/auth/change-password", {
        ...values,
        refreshToken: values.refreshToken ?? useAuthStore.getState().refreshToken ?? undefined,
      }),
  });
}
