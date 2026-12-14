import { getToken, handleUnauthorized } from './auth'

export interface ApiFixedExpense {
  id: number
  userId: number
  label: string
  icon: string | null
  color: string | null
  description: string
  amount: number
  type: string
  category: string | null
  budget_type: string | null
  account_id: number | null
  position: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface FixedExpenseInput {
  label: string
  description: string
  amount: number
  type: 'expense' | 'income'
  icon?: string | null
  color?: string | null
  category?: string | null
  budget_type?: string | null
  account_id?: number | null
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

async function request<T>(
  path: string,
  options?: { method?: string; body?: unknown },
): Promise<T> {
  const { method = 'GET', body } = options ?? {}
  const token = getToken()
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  if (method !== 'GET') headers['Content-Type'] = 'application/json'

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 204) return undefined as T

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    handleUnauthorized(res.status)
    throw new Error(data.error || 'Ocurrió un error, intenta de nuevo')
  }
  return data as T
}

export async function fetchFixedExpenses(): Promise<ApiFixedExpense[]> {
  return request<ApiFixedExpense[]>('/fixed-expenses')
}

export async function createFixedExpense(body: FixedExpenseInput): Promise<ApiFixedExpense> {
  return request<ApiFixedExpense>('/fixed-expenses', { method: 'POST', body })
}

export async function updateFixedExpense(
  id: number,
  body: Partial<FixedExpenseInput>,
): Promise<ApiFixedExpense> {
  return request<ApiFixedExpense>(`/fixed-expenses/${id}`, { method: 'PUT', body })
}

export async function reorderFixedExpenses(ids: number[]): Promise<ApiFixedExpense[]> {
  return request<ApiFixedExpense[]>('/fixed-expenses/reorder', { method: 'PUT', body: { ids } })
}

export async function deleteFixedExpense(id: number): Promise<void> {
  return request<void>(`/fixed-expenses/${id}`, { method: 'DELETE' })
}
