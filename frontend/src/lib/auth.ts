import { API_BASE_URL, ApiError, extractApiErrorMessage } from "./api";

export const GOOGLE_SIGN_IN_URL = `${API_BASE_URL}/api/v1/auth/google/start`;

export function getOAuthErrorMessage(
  errorCode: string | null | undefined,
): string | null {
  if (!errorCode) {
    return null;
  }
  switch (errorCode) {
    case "google_cancelled":
      return "Google sign-in was cancelled.";
    case "google_state_invalid":
      return "Your Google sign-in session expired. Please try again.";
    case "google_auth_failed":
    default:
      return "Unable to sign in with Google. Please try again.";
  }
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
}

export interface AuthSession {
  access_token: string;
  token_type: "bearer";
  user: AuthUser;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name?: string | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

async function postAuthEndpoint(
  path: string,
  payload?: unknown,
  signal?: AbortSignal,
): Promise<AuthSession> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(payload !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
    signal,
  });

  if (!response.ok) {
    const message = await extractApiErrorMessage(
      response,
      `Authentication request failed with status ${response.status}`,
    );
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as AuthSession;
}

export function registerUser(payload: RegisterPayload): Promise<AuthSession> {
  return postAuthEndpoint("/api/v1/auth/register", payload);
}

export function loginUser(payload: LoginPayload): Promise<AuthSession> {
  return postAuthEndpoint("/api/v1/auth/login", payload);
}

export function refreshAuthSession(signal?: AbortSignal): Promise<AuthSession> {
  return postAuthEndpoint("/api/v1/auth/refresh", undefined, signal);
}

export async function logoutUser(): Promise<void> {
  await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
}

export async function fetchCurrentUser(
  accessToken: string,
  signal?: AbortSignal,
): Promise<AuthUser> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    signal,
  });

  if (!response.ok) {
    const message = await extractApiErrorMessage(
      response,
      `Unable to load profile (status ${response.status})`,
    );
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as AuthUser;
}
