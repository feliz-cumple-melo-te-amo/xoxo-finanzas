import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  clearSession,
  getToken,
  getTokenExpiration,
  handleUnauthorized,
  isTokenExpired,
  readSession,
  SESSION_EXPIRED_EVENT,
  SESSION_KEY,
} from "./auth"

const makeToken = (payload: Record<string, unknown>): string =>
  `header.${btoa(JSON.stringify(payload))}.signature`

const storeSession = (token: string) => {
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ user: { id: 1, username: "demo", email: "demo@example.com" }, token }),
  )
}

describe("token expiration helpers", () => {
  it("reads exp from the JWT payload in milliseconds", () => {
    const token = makeToken({ exp: 1_700_000_000 })
    expect(getTokenExpiration(token)).toBe(1_700_000_000_000)
  })

  it("returns null when the token has no exp or cannot be decoded", () => {
    expect(getTokenExpiration(makeToken({ sub: 1 }))).toBeNull()
    expect(getTokenExpiration("not-a-jwt")).toBeNull()
  })

  it("detects expired and still-valid tokens", () => {
    const now = 1_700_000_000_000
    expect(isTokenExpired(makeToken({ exp: now / 1000 - 1 }), now)).toBe(true)
    expect(isTokenExpired(makeToken({ exp: now / 1000 + 1 }), now)).toBe(false)
  })
})

describe("session storage", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("reads a stored session", () => {
    const token = makeToken({ exp: Math.floor(Date.now() / 1000) + 60 })
    storeSession(token)
    expect(readSession()?.token).toBe(token)
  })

  it("returns null for malformed session data", () => {
    localStorage.setItem(SESSION_KEY, "not-json")
    expect(readSession()).toBeNull()
  })

  it("returns the token while it is valid", () => {
    const token = makeToken({ exp: Math.floor(Date.now() / 1000) + 60 })
    storeSession(token)
    expect(getToken()).toBe(token)
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull()
  })
})

describe("automatic session expiration", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("clears an expired token and notifies the app", () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)

    const token = makeToken({ exp: Math.floor(Date.now() / 1000) - 1 })
    storeSession(token)

    expect(getToken()).toBeNull()
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
    expect(listener).toHaveBeenCalledTimes(1)

    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })

  it("expires the session on a 401 response", () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)

    const token = makeToken({ exp: Math.floor(Date.now() / 1000) + 60 })
    storeSession(token)

    handleUnauthorized(401)
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
    expect(listener).toHaveBeenCalledTimes(1)

    // Otra petición que también recibe 401 no duplica el aviso.
    handleUnauthorized(401)
    expect(listener).toHaveBeenCalledTimes(1)

    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })

  it("ignores non-401 errors", () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)

    storeSession(makeToken({ exp: Math.floor(Date.now() / 1000) + 60 }))
    handleUnauthorized(500)

    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull()
    expect(listener).not.toHaveBeenCalled()

    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })

  it("clears the session without notifying when there was none", () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)

    clearSession()
    handleUnauthorized(401)

    expect(listener).not.toHaveBeenCalled()
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })
})
