export interface ApiUser {
  id: number
  username: string
  email: string
  accepted_terms?: boolean
  terms_version?: string | null
  accepted_at?: string | null
  ai_consent?: boolean
  avatar_url?: string | null
}

export interface AuthResponse {
  user: ApiUser
  token: string
}

export interface StoredSession {
  user: ApiUser
  token: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

export const SESSION_KEY = 'financeai.session'

/** Evento global que avisa a la app de que la sesión dejó de ser válida. */
export const SESSION_EXPIRED_EVENT = 'financeai:session-expired'

const decodeBase64Url = (value: string): string => {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padding = (4 - (base64.length % 4)) % 4
  return atob(base64 + '='.repeat(padding))
}

/**
 * Devuelve la fecha de expiración (`exp` del JWT) en milisegundos, o null si
 * el token no se puede decodificar o no trae `exp`.
 */
export function getTokenExpiration(token: string): number | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const data = JSON.parse(decodeBase64Url(payload)) as { exp?: unknown }
    return typeof data.exp === 'number' && Number.isFinite(data.exp) ? data.exp * 1000 : null
  } catch {
    return null
  }
}

export function isTokenExpired(token: string, now = Date.now()): boolean {
  const expiresAt = getTokenExpiration(token)
  return expiresAt !== null && expiresAt <= now
}

export function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredSession>
    if (!parsed?.user || typeof parsed.token !== 'string' || !parsed.token) return null
    return { user: parsed.user, token: parsed.token }
  } catch {
    return null
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* localStorage no disponible */
  }
}

/**
 * Elimina la sesión y notifica a la app una sola vez. Si no había sesión
 * guardada no dispara el evento (evita avisos duplicados por varias
 * peticiones que reciben 401 al mismo tiempo).
 */
export function expireSession(): void {
  let hadSession = false
  try {
    hadSession = localStorage.getItem(SESSION_KEY) !== null
  } catch {
    /* localStorage no disponible */
  }

  clearSession()

  if (hadSession && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }
}

/** Cierra la sesión cuando el backend responde 401 (token expirado/inválido). */
export function handleUnauthorized(status: number): void {
  if (status === 401) expireSession()
}

export function getToken(): string | null {
  const session = readSession()
  if (!session) return null

  if (isTokenExpired(session.token)) {
    expireSession()
    return null
  }

  return session.token
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', { email, password })
}

export async function forgotPassword(email: string): Promise<{ message: string }> {
  return request<{ message: string }>('/auth/forgot-password', { email })
}

export async function resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
  return request<{ message: string }>('/auth/reset-password', { token, newPassword })
}

async function request<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new Error(data.error || 'Ocurrió un error, intenta de nuevo')
  }

  return data as T
}
