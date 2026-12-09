import axios, { type AxiosError, type AxiosRequestConfig } from "axios";
import type { ApiResponse, AuthResponse } from "@frugal/shared-types";
import { useAuthStore } from "@/stores/authStore";

const baseURL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

/** Read the persisted zustand auth state without importing the store (avoids cycles). */
function readToken(): string | null {
  try {
    const raw = localStorage.getItem("frugal-auth");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { accessToken?: string | null } };
    return parsed?.state?.accessToken ?? null;
  } catch {
    return null;
  }
}

api.interceptors.request.use((config) => {
  const token = readToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

type RetriableConfig = AxiosRequestConfig & { _retry?: boolean };

let refreshPromise: Promise<string | null> | null = null;

/** Exchange the stored refresh token for a new pair (rotation). Returns the new access token. */
async function refreshAccessToken(): Promise<string | null> {
  try {
    const refreshToken = useAuthStore.getState().refreshToken;
    if (!refreshToken) return null;
    const response = await axios.post<ApiResponse<AuthResponse>>(`${baseURL}/auth/refresh`, {
      refreshToken,
    });
    const data = response.data.data;
    useAuthStore.getState().setSession(data);
    return data.accessToken;
  } catch {
    return null;
  }
}

function forceLogout() {
  useAuthStore.getState().clearSession();
  localStorage.removeItem("frugal-auth");
  if (window.location.pathname !== "/login") {
    window.location.href = "/login";
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;
    const url = config?.url ?? "";
    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/auth/register") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/forgot-password") ||
      url.includes("/auth/reset-password") ||
      url.includes("/auth/verify-email");

    if (error.response?.status === 401 && config && !config._retry && !isAuthEndpoint) {
      config._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise;
      if (newToken) {
        config.headers = { ...config.headers, Authorization: `Bearer ${newToken}` };
        return api(config);
      }
      forceLogout();
    } else if (error.response?.status === 401 && !isAuthEndpoint) {
      forceLogout();
    }
    return Promise.reject(error);
  },
);

/** GET and unwrap the `{ success, data }` envelope. */
export async function getData<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await api.get<ApiResponse<T>>(url, config);
  return response.data.data;
}

export async function postData<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const response = await api.post<ApiResponse<T>>(url, body, config);
  return response.data.data;
}

export async function patchData<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const response = await api.patch<ApiResponse<T>>(url, body, config);
  return response.data.data;
}

export async function deleteData<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await api.delete<ApiResponse<T>>(url, config);
  return response.data.data;
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; errors?: unknown } | undefined;
    if (data?.message) {
      if (Array.isArray(data.errors)) {
        const messages = data.errors
          .map((e) => (e as { message?: string })?.message)
          .filter(Boolean) as string[];
        if (messages.length > 0) return `${data.message}: ${messages.join(", ")}`;
      }
      return data.message;
    }
    return error.message || "Request failed";
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
