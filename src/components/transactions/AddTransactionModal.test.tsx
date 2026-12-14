import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import AddTransactionModal from "./AddTransactionModal"
import type { ApiTransaction } from "@/api/transactions"

vi.mock("@/api/transactions", () => ({
  fetchTransactions: vi.fn(async () => []),
  createTransaction: vi.fn(async (body: Record<string, unknown>) => ({
    id: 99,
    ...body,
    merged: true,
    grouped: 3,
  })),
  updateTransaction: vi.fn(async (_id: number, body: Record<string, unknown>) => ({
    id: 7,
    ...body,
  })),
}))

vi.mock("@/api/accounts", () => ({
  fetchAccounts: vi.fn(async () => [
    { id: 1, name: "Débito", type: "debit", initial_balance: 1000, credit_limit: null },
  ]),
}))

vi.mock("@/api/installments", () => ({
  fetchInstallments: vi.fn(async () => []),
}))

const groupedTransaction = {
  id: 7,
  date: "2026-12-10",
  description: "Café",
  amount: 120,
  type: "expense",
  category: "Comida",
  budget_type: "want",
  account_id: 1,
  destination_account_id: null,
  userId: 1,
  consolidated_dates: [
    { date: "2026-12-03", amount: 60 },
    { date: "2026-12-10", amount: 60 },
  ],
} as ApiTransaction

beforeEach(() => {
  vi.clearAllMocks()
})

describe("AddTransactionModal — movimientos agrupados (FEAT-04)", () => {
  it("warns that an edited row represents several dates of the month", async () => {
    render(
      <AddTransactionModal open onClose={vi.fn()} onAdd={vi.fn()} transaction={groupedTransaction} />,
    )

    expect(await screen.findByText(/Movimiento agrupado · 2 movimientos/)).toBeTruthy()
    expect(screen.getByText(/Fechas: 03 dic 26 · 10 dic 26/)).toBeTruthy()
    expect(screen.getByText(/el saldo de la cuenta se ajusta solo por la diferencia/i)).toBeTruthy()
  })

  it("mentions automatic grouping when creating a new movement", async () => {
    render(<AddTransactionModal open onClose={vi.fn()} onAdd={vi.fn()} />)

    expect(await screen.findByText(/se sumará a un solo registro con el historial de fechas/)).toBeTruthy()
  })

  it("returns the merged result so the screen can announce it", async () => {
    const onAdd = vi.fn()
    const onClose = vi.fn()
    render(<AddTransactionModal open onClose={onClose} onAdd={onAdd} />)

    fireEvent.change(await screen.findByPlaceholderText("Descripción"), {
      target: { value: "Café" },
    })
    fireEvent.change(screen.getByPlaceholderText("Monto $0.00"), { target: { value: "25" } })
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }))

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ merged: true, grouped: 3 }))
    expect(onClose).toHaveBeenCalled()
  })
})
