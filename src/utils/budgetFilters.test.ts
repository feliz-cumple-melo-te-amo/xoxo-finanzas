import { describe, it, expect } from "vitest"
import {
  filterBudgetCategories,
  formatMonthKey,
  monthKey,
  shiftMonthKey,
  type BudgetCategoryFilters,
} from "./budgetFilters"
import type { BudgetCategoryGroup } from "@/api/budgets"

const group = (
  budgetType: string | null,
  name: string,
  items: Array<{ category: string; spent: number }>,
): BudgetCategoryGroup => {
  const total = items.reduce((sum, item) => sum + item.spent, 0)
  return {
    budgetType,
    name,
    icon: "",
    color: "#000",
    total,
    share: 0,
    items: items.map((item) => ({
      category: item.category,
      spent: item.spent,
      share: 0,
    })),
  }
}

const groups = [
  group("need", "Necesidades", [
    { category: "Comida", spent: 60 },
    { category: "Transporte", spent: 40 },
  ]),
  group("want", "Deseos", [{ category: "Cine", spent: 25 }]),
  group("save", "Ahorro", [{ category: "Fondo", spent: 15 }]),
  group(null, "No aplica", []),
]

const filters = (
  overrides: Partial<BudgetCategoryFilters> = {},
): BudgetCategoryFilters => ({
  type: "",
  search: "",
  onlyWithSpent: false,
  ...overrides,
})

describe("month keys", () => {
  it("formats the local month", () => {
    expect(monthKey(new Date(2026, 11, 14))).toBe("2026-12")
  })

  it("shifts across year boundaries", () => {
    expect(shiftMonthKey("2026-12", 1)).toBe("2027-01")
    expect(shiftMonthKey("2026-01", -1)).toBe("2025-12")
    expect(shiftMonthKey("2026-06", 0)).toBe("2026-06")
  })

  it("falls back to the current month for invalid keys", () => {
    expect(shiftMonthKey("nope", 1)).toBe(monthKey())
  })

  it("builds a readable label", () => {
    expect(formatMonthKey("2026-12")).toMatch(/2026/)
    expect(formatMonthKey("2026-12")).toMatch(/^[A-Z]/)
  })
})

describe("filterBudgetCategories", () => {
  it("returns everything when there are no filters", () => {
    expect(filterBudgetCategories(groups, filters(), 140)).toHaveLength(4)
  })

  it("filters by 50/30/20 classification", () => {
    const result = filterBudgetCategories(
      groups,
      filters({ type: "want" }),
      140,
    )
    expect(result.map((g) => g.name)).toEqual(["Deseos"])
  })

  it("filters the unclassified group", () => {
    const result = filterBudgetCategories(
      groups,
      filters({ type: "none" }),
      140,
    )
    expect(result.map((g) => g.budgetType)).toEqual([null])
  })

  it("searches categories, recalculates totals and hides empty groups", () => {
    const result = filterBudgetCategories(
      groups,
      filters({ search: "trans" }),
      140,
    )

    expect(result).toHaveLength(1)
    expect(result[0].name).toBe("Necesidades")
    expect(result[0].items.map((i) => i.category)).toEqual(["Transporte"])
    expect(result[0].total).toBe(40)
    expect(result[0].share).toBe(28.6)
  })

  it("hides groups without movements", () => {
    const result = filterBudgetCategories(
      groups,
      filters({ onlyWithSpent: true }),
      140,
    )
    expect(result.map((g) => g.name)).toEqual([
      "Necesidades",
      "Deseos",
      "Ahorro",
    ])
  })

  it("combines classification and search", () => {
    const result = filterBudgetCategories(
      groups,
      filters({ type: "need", search: "comida" }),
      140,
    )
    expect(result).toHaveLength(1)
    expect(result[0].items.map((i) => i.category)).toEqual(["Comida"])
  })

  it("returns an empty list when nothing matches", () => {
    expect(
      filterBudgetCategories(groups, filters({ search: "viaje" }), 140),
    ).toEqual([])
  })
})
