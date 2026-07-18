/**
 * Thin fetch wrapper for talking to the BlogForge backend.
 *
 * - Always sends the session cookie (`credentials: "include"`) so NextAuth's
 *   JWT cookie set on the backend domain is forwarded back.
 * - Centralizes JSON encoding, error parsing, and 401 handling.
 *
 * Configure the base URL via `VITE_API_URL` (see `.env.example`). Defaults to
 * `http://localhost:3000` so a fresh clone "just works" when running the
 * backend locally on its default port.
 */

const RAW_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:3000";

export const API_BASE_URL = RAW_BASE_URL.replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

// Anything JSON.stringify can produce. We accept arbitrary objects so callers
// don't have to add an index signature to every typed payload.
type Json = unknown;

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: Json | FormData;
  query?: Record<string, string | number | boolean | undefined | null>;
  /**
   * If true (default), a 401 response will trigger a redirect to the backend's
   * `/api/auth/signin` endpoint with the current location as `callbackUrl`.
   * Set to false for endpoints where you want to handle 401 yourself
   * (e.g. checking session existence on `/api/me`).
   */
  redirectOnUnauthorized?: boolean;
}

const buildQueryString = (
  query: ApiRequestOptions["query"]
): string => {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

const redirectToSignIn = () => {
  if (typeof window === "undefined") return;
  const callbackUrl = encodeURIComponent(window.location.href);
  window.location.href = `${API_BASE_URL}/api/auth/signin?callbackUrl=${callbackUrl}`;
};

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    body,
    query,
    headers,
    redirectOnUnauthorized = true,
    ...rest
  } = options;

  const url = `${API_BASE_URL}${path}${buildQueryString(query)}`;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(isFormData || body === undefined ? {} : { "Content-Type": "application/json" }),
    ...((headers as Record<string, string>) ?? {}),
  };

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      credentials: "include",
      headers: finalHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
    });
  } catch (err) {
    throw new ApiError(
      err instanceof Error ? err.message : "Network error",
      0,
      null
    );
  }

  if (response.status === 401 && redirectOnUnauthorized) {
    redirectToSignIn();
    throw new ApiError("Unauthorized", 401, null);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : await response.text();

  if (!response.ok) {
    const message =
      (isJson && payload && typeof payload === "object" && "error" in (payload as object)
        ? String((payload as { error: unknown }).error)
        : typeof payload === "string" && payload
          ? payload
          : response.statusText) || `Request failed with ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: Json | FormData, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: Json | FormData, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PUT", body }),
  patch: <T>(path: string, body?: Json | FormData, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PATCH", body }),
  delete: <T = void>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),
};

export const signInUrl = () => {
  const callbackUrl =
    typeof window !== "undefined" ? encodeURIComponent(window.location.href) : "";
  return `${API_BASE_URL}/api/auth/signin${callbackUrl ? `?callbackUrl=${callbackUrl}` : ""}`;
};

export const signOutUrl = () => {
  const callbackUrl =
    typeof window !== "undefined" ? encodeURIComponent(window.location.origin) : "";
  return `${API_BASE_URL}/api/auth/signout${callbackUrl ? `?callbackUrl=${callbackUrl}` : ""}`;
};
