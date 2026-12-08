/**
 * HTTP client for the ResolveX API gateway.
 *
 * - The access token lives in memory only; the refresh token is an httpOnly cookie the browser sends to
 *   /v1/auth/refresh, so a page reload restores the session without exposing tokens to JS storage.
 * - On a 401 the client refreshes once (single-flight across concurrent requests) and retries.
 * - Errors are normalised from the backend envelope {"error": {code, message, field_errors}}.
 */

export const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "").replace(/\/+$/, "")

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: { field: string; message: string }[]

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors: { field: string; message: string }[] = [],
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

let accessToken: string | null = null
let refreshInFlight: Promise<string> | null = null
let unauthorizedHandler: (() => void) | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function clearAccessToken(): void {
  accessToken = null
}

/** Called when the session cannot be refreshed (e.g. to send the user back to /login). */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

type Query = Record<string, string | number | boolean | null | undefined>

export interface RequestOptions {
  body?: unknown
  query?: Query
  signal?: AbortSignal
  /** Send the dashboard access token and refresh on 401 (default true). */
  auth?: boolean
  /** Explicit bearer token (e.g. a widget session token) instead of the dashboard token. */
  bearer?: string
  headers?: Record<string, string>
}

export function url(path: string, query?: Query): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") qs.set(key, String(value))
  }
  const suffix = qs.toString()
  return `${API_BASE}${path}${suffix ? `?${suffix}` : ""}`
}

async function send(method: string, path: string, options: RequestOptions, token: string | null) {
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers }
  let body: BodyInit | undefined
  if (options.body instanceof FormData) {
    body = options.body
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json"
    body = JSON.stringify(options.body)
  }
  const bearer = options.bearer ?? token
  if (bearer) headers.Authorization = `Bearer ${bearer}`
  return fetch(url(path, options.query), {
    method,
    headers,
    body,
    signal: options.signal,
    credentials: "include",
  })
}

async function toError(response: Response): Promise<ApiError> {
  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    // Non-JSON error (e.g. gateway timeout page).
  }
  const error = (payload as { error?: { code?: string; message?: string; field_errors?: unknown } } | null)?.error
  if (error && typeof error.message === "string") {
    const fieldErrors = Array.isArray(error.field_errors)
      ? (error.field_errors as { field: string; message: string }[])
      : []
    return new ApiError(response.status, error.code ?? "error", error.message, fieldErrors)
  }
  const fallback =
    response.status === 0 || response.status >= 502
      ? "The server is unavailable. Please try again in a moment."
      : `Request failed (${response.status}).`
  return new ApiError(response.status, "http_error", fallback)
}

async function parse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth !== false && options.bearer === undefined
  let response: Response
  try {
    response = await send(method, path, options, useAuth ? accessToken : null)
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause
    throw new ApiError(0, "network_error", "Cannot reach the server. Check your connection and try again.")
  }

  if (response.status === 401 && useAuth && !path.startsWith("/v1/auth/")) {
    try {
      await refreshSession()
    } catch {
      clearAccessToken()
      unauthorizedHandler?.()
      throw await toError(response)
    }
    response = await send(method, path, options, accessToken)
    if (response.status === 401) {
      clearAccessToken()
      unauthorizedHandler?.()
    }
  }

  if (!response.ok) throw await toError(response)
  return parse<T>(response)
}

/**
 * Exchanges the refresh cookie for a new access token. Concurrent callers share one request so a burst
 * of 401s does not rotate the refresh token several times (which the server treats as token theft).
 */
export function refreshSession(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const response = await send("POST", "/v1/auth/refresh", {}, null)
      if (!response.ok) throw await toError(response)
      const data = (await response.json()) as { access_token: string }
      accessToken = data.access_token
      lastRefreshPayload = data
      return data.access_token
    })().finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

let lastRefreshPayload: unknown = null

/** The full body of the most recent successful refresh (TokenResponse), for session bootstrap. */
export function takeLastRefreshPayload<T>(): T | null {
  const payload = lastRefreshPayload as T | null
  lastRefreshPayload = null
  return payload
}

export const http = {
  get: <T>(path: string, options?: RequestOptions) => request<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PATCH", path, { ...options, body }),
  delete: <T = void>(path: string, options?: RequestOptions) => request<T>("DELETE", path, options),
}
