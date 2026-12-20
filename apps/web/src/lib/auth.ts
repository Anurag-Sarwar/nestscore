import { apiRequest, setAccessToken } from "./api";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

interface AuthResponse {
  accessToken: string;
  user?: AuthUser;
}

export async function fetchMe(): Promise<AuthUser> {
  const data = await apiRequest<AuthUser | { user: AuthUser }>("/api/v1/auth/me");
  return "user" in data ? data.user : data;
}

async function postAuth(path: string, payload?: unknown): Promise<AuthUser> {
  const res = await apiRequest<AuthResponse>(path, {
    method: "POST",
    body: payload ? JSON.stringify(payload) : undefined,
  });
  setAccessToken(res.accessToken);
  return res.user ?? (await fetchMe());
}

export const demoLogin = () => postAuth("/api/v1/auth/demo-login");

export const loginWithEmail = (email: string, password: string) =>
  postAuth("/api/v1/auth/login", { email, password });

export const registerAccount = (name: string, email: string, password: string) =>
  postAuth("/api/v1/auth/register", { name, email, password });

export async function restoreSession(): Promise<AuthUser | null> {
  try {
    return await postAuth("/api/v1/auth/refresh");
  } catch {
    setAccessToken(null);
    return null;
  }
}

export async function logoutAccount(): Promise<void> {
  try {
    await apiRequest<void>("/api/v1/auth/logout", { method: "POST" });
  } finally {
    setAccessToken(null);
  }
}