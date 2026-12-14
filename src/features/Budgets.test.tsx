import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import BudgetsScreen from "./Budgets"
import { fetchBudgetSummary, type BudgetSummary } from "@/api/budgets"
import { monthKey, shiftMonthKey } from "@/utils/budgetFilters"

vi.mock("@/api/budgets", () => ({
  fetchBudgetSummary: vi.fn(),
  updateBudget: vi.fn(),
  createBudget: vi.fn(),
  updateBudgetSettings: vi.fn(),
}))

const mockedFetch = vi.mocked(fetchBudgetSummary)

const summaryFor = (month: string): BudgetSummary => ({
  month: `${month}-01`,
  monthLabel: "Diciembre",
  theoreticalIncome: 1000,
  realIncome: 1000,
  totalSpent: 100,
  rule: [
    {
      id: 1,
      exists: true,
      budgetType: "need",
      name: "Necesidades",
      icon: "🏠",
      color: "#3B82F6",
      percentage: 50,
      target: 500,
      spent: 60,
      remaining: 440,
    },
    {
      id: 2,
      exists: true,
      budgetType: "want",
      name: "Deseos",
      icon: "🎯",
      color: "#F59E0B",
      percentage: 30,
      target: 300,
      spent: 40,
      remaining: 260,
    },
    {
      id: 3,
      exists: true,
      budgetType: "save",
      name: "Ahorro",
      icon: "💰",
      color: "#06D6A0",
      percentage: 20,
      target: 200,
      spent: 0,
      remaining: 200,
    },
  ],
  categories: [
    {
      budgetType: "need",
      name: "Necesidades",
      icon: "🏠",
      color: "#3B82F6",
      total: 60,
      share: 60,
      items: [{ category: "Comida", spent: 60, share: 60 }],
    },
    {
      budgetType: "want",
      name: "Deseos",
      icon: "🎯",
      color: "#F59E0B",
      total: 40,
      share: 40,
      items: [{ category: "Cine", spent: 40, share: 40 }],
    },
    {
      budgetType: "save",
      name: "Ahorro",
      icon: "💰",
      color: "#06D6A0",
      total: 0,
      share: 0,
      items: [],
    },
    {
      budgetType: null,
      name: "No aplica",
      icon: "➖",
      color: "#A3A3C2",
      total: 0,
      share: 0,
      items: [],
    },
  ],
})

beforeEach(() => {
  vi.clearAllMocks()
  mockedFetch.mockImplementation(async (month) =>
    summaryFor(month ?? monthKey()),
  )
})

describe("BudgetsScreen filters", () => {
  it("loads the selected month and navigates to the previous month", async () => {
    const user = userEvent.setup()
    render(<BudgetsScreen />)

    await screen.findByText("Por Categoría")
    expect(mockedFetch).toHaveBeenCalledWith(monthKey())

    await user.click(screen.getByLabelText("Mes anterior"))
    const previous = shiftMonthKey(monthKey(), -1)

    await waitFor(() => expect(mockedFetch).toHaveBeenCalledWith(previous))
    expect(await screen.findByText("Volver al mes actual")).toBeInTheDocument()
  })

  it("filters categories by classification", async () => {
    const user = userEvent.setup()
    render(<BudgetsScreen />)
    await screen.findByText("Por Categoría")

    expect(screen.getByText("Comida")).toBeInTheDocument()

    await user.selectOptions(
      screen.getByLabelText("Filtrar por clasificación"),
      "want",
    )

    expect(screen.queryByText("Comida")).not.toBeInTheDocument()
    expect(screen.getByText("Cine")).toBeInTheDocument()
  })

  it("searches categories and shows an empty state when nothing matches", async () => {
    const user = userEvent.setup()
    render(<BudgetsScreen />)
    await screen.findByText("Por Categoría")

    const search = screen.getByLabelText("Buscar categoría")
    await user.type(search, "cine")
    expect(screen.getByText("Cine")).toBeInTheDocument()
    expect(screen.queryByText("Comida")).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, "viaje")
    expect(
      screen.getByText(
        "Ninguna categoría coincide con los filtros seleccionados.",
      ),
    ).toBeInTheDocument()
  })

  it("can hide groups without movements and clear the filters", async () => {
    const user = userEvent.setup()
    render(<BudgetsScreen />)
    await screen.findByText("Por Categoría")

    const groupLabels = () =>
      screen.queryAllByText("No aplica").filter((el) => el.tagName !== "OPTION")

    expect(groupLabels().length).toBeGreaterThan(0)

    await user.click(screen.getByRole("button", { name: "Solo con gastos" }))
    expect(groupLabels()).toHaveLength(0)

    await user.click(screen.getByRole("button", { name: "Limpiar" }))
    expect(groupLabels().length).toBeGreaterThan(0)
  })
})
