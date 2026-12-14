import { describe, it, expect } from "vitest"
import { cashFlowByAccount } from "./dashboardCalc"
import type { ApiAccount } from "@/api/accounts"
import type { ApiTransaction } from "@/api/transactions"

const account = (id: number, name: string): ApiAccount =>
  ({
    id,
    name,
    type: "debit",
    initial_balance: 0,
    credit_limit: null,
    interest_rate: null,
    last_interest_at: null,
    cutoff_day: null,
    payment_due_day: null,
    is_active: true,
    created_at: "",
    updated_at: "",
    userId: 1,
  }) as ApiAccount

const txn = (overrides: Partial<ApiTransaction> & Record<string, unknown> = {}): ApiTransaction =>
  ({
    id: 1,
    date: "2026-12-02",
    description: "Movimiento",
    amount: 100,
    type: "expense",
    category: "Comida",
    budget_type: null,
    account_id: 1,
    destination_account_id: null,
    userId: 1,
    ...overrides,
  }) as ApiTransaction

describe("cashFlowByAccount", () => {
  const accounts = [account(1, "Débito"), account(2, "Efectivo"), account(3, "Ahorro")]

  it("counts movements touching each account in the selected window", () => {
    const txns = [
      txn({ id: 1, account_id: 1, amount: 100, type: "expense" }),
      txn({ id: 2, account_id: 1, amount: 50, type: "income" }),
      txn({ id: 3, account_id: 1, destination_account_id: 2, amount: 30, type: "transfer" }),
      txn({ id: 4, account_id: 2, amount: 15, type: "expense" }),
      txn({ id: 5, date: "2026-11-30", account_id: 1, amount: 999, type: "expense" }),
    ]

    const result = cashFlowByAccount(txns, accounts, { year: 2026, month: 11 }, 1)

    expect(result.map((r) => [r.account, r.movimientos])).toEqual([
      ["Débito", 3],
      ["Efectivo", 2],
    ])
    const debit = result.find((r) => r.account === "Débito")!
    expect(debit.ingresos).toBe(50)
    expect(debit.gastos).toBe(130)
    expect(debit.flujo).toBe(-80)
  })

  it("includes several months when a range is requested and ignores empty accounts", () => {
    const txns = [
      txn({ id: 1, date: "2026-10-05", account_id: 1 }),
      txn({ id: 2, date: "2026-12-05", account_id: 1 }),
      txn({ id: 3, date: "2026-12-06", account_id: 2, type: "income", amount: 20 }),
    ]
    const result = cashFlowByAccount(txns, accounts, { year: 2026, month: 11 }, 3)
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({ account: "Débito", movimientos: 2 })
    expect(result.some((r) => r.account === "Ahorro")).toBe(false)
  })
})
