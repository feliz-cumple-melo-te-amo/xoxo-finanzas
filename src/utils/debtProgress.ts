import type { ApiTransaction } from "@/api/transactions"

export interface PaymentProgress {
  original: number
  paid: number
  pending: number
  pct: number
  settled: boolean
}

/**
 * FEAT-01: payment progress for debts and receivables. Handles a single full
 * payment, several partial payments, and no payments yet without dividing by
 * zero or showing percentages outside 0–100.
 */
export function paymentProgress(
  originalAmount: number | string,
  paidAmount: number | string,
  status?: string | null,
): PaymentProgress {
  const original = Math.max(0, Number(originalAmount) || 0)
  const paidRaw = Math.max(0, Number(paidAmount) || 0)
  const paid = original > 0 ? Math.min(paidRaw, original) : paidRaw
  const pending = Math.max(0, Math.round((original - paidRaw) * 100) / 100)
  const pct = original > 0 ? Math.min(100, Math.max(0, Math.round((paidRaw / original) * 100))) : 0
  const settled = status === "paid" || (original > 0 && pending <= 0.005)
  return { original, paid, pending, pct, settled }
}

/**
 * Movement history linked to a receivable or debt (abonos/cuotas registered).
 * Oldest first so the UI can show how many partial payments exist and when the
 * latest one happened.
 */
export function linkedPayments(
  txns: ApiTransaction[],
  field: "receivable_id" | "debt_id",
  id: number,
  movementType?: string,
): ApiTransaction[] {
  return txns
    .filter((t) => Number(t[field]) === id)
    .filter((t) => (movementType ? t.type === movementType : true))
    .slice()
    .sort((a, b) => String(a.date ?? "").localeCompare(String(b.date ?? "")))
}
