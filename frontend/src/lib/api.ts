import type { ApiErrorBody } from "./types";
import { demoRequest } from "./demoApi";

/** NEXT_PUBLIC_DEMO=true runs the whole site on sample data in the browser, with no backend. */
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "true";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";
const TOKEN_KEY = "bookease_token";

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

// The token lives in localStorage to keep the project simple.
// A production app would more likely use an httpOnly cookie (see README "Next steps").
export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable (private mode etc.) */
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function api<T>(path: string, options: { method?: Method; body?: unknown } = {}): Promise<T> {
  if (DEMO) {
    return (await demoRequest(options.method ?? "GET", path, options.body, getToken())) as T;
  }

  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Is the backend running?");
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;

  if (!res.ok) {
    const err = (data ?? {}) as Partial<ApiErrorBody>;
    if (res.status === 401 && token) {
      // Token expired or invalid: forget it so the UI shows the logged-out state.
      setToken(null);
    }
    throw new ApiError(res.status, err.message ?? `Request failed (${res.status})`, err.fieldErrors ?? {});
  }
  return data as T;
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const fields = Object.entries(e.fieldErrors);
    if (fields.length > 0) return fields.map(([f, m]) => `${f}: ${m}`).join(", ");
    return e.message;
  }
  return "Something went wrong";
}
