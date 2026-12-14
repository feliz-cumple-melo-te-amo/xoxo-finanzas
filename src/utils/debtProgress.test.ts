import { describe, it, expect } from "vitest"
import { linkedPayments, paymentProgress } from "./debtProgress"
import type { ApiTransaction } from "@/api/transactions"

const txn = (overrides: Partial<ApiTransaction> & Record<string, unknown> = {}): ApiTransaction =>
  ({
    id: 1,
    date: "2026-12-01",
    description: "Cobro",
    amount: 100,
    type: "income",
    category: "Cobros",
    budget_type: null,
    account_id: 3,
    destination_account_id: null,
    userId: 1,
    ...overrides,
  }) as ApiTransaction

describe("paymentProgress", () => {
  it("handles a loan without payments", () => {
    const progress = paymentProgress(1000, 0, "pending")
    expect(progress).toMatchObject({ original: 1000, paid: 0, pending: 1000, pct: 0, settled: false })
  })

  it("handles several partial payments", () => {
    expect(paymentProgress(1000, 250)).toMatchObject({ paid: 250, pending: 750, pct: 25, settled: false })
    expect(paymentProgress(1000, 750).pct).toBe(75)
  })

  it("handles a single full payment", () => {
    expect(paymentProgress(500, 500)).toMatchObject({ pending: 0, pct: 100, settled: true })
  })

  it("clamps overpayments and respects the paid status", () => {
    const progress = paymentProgress(500, 650, "paid")
    expect(progress.paid).toBe(500)
    expect(progress.pct).toBe(100)
    expect(progress.settled).toBe(true)
  })

  it("never divides by zero", () => {
    expect(paymentProgress(0, 0)).toMatchObject({ original: 0, pending: 0, pct: 0 })
  })
})

describe("linkedPayments", () => {
  it("returns only movements linked to the requested record, oldest first", () => {
    const list = [
      txn({ id: 3, date: "2026-12-10", receivable_id: 9 }),
      txn({ id: 1, date: "2026-12-02", receivable_id: 9 }),
      txn({ id: 2, date: "2026-12-05", receivable_id: 8 }),
    ]
    expect(linkedPayments(list, "receivable_id", 9).map((t) => t.id)).toEqual([1, 3])
    expect(linkedPayments(list, "receivable_id", 9, "income").map((t) => t.id)).toEqual([1, 3])
    expect(linkedPayments(list, "debt_id", 9)).toHaveLength(0)
  })
})
