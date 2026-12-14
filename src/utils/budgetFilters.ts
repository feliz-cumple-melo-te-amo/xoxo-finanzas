import type { BudgetCategoryGroup } from "@/api/budgets"

export type BudgetTypeFilter = "" | "need" | "want" | "save" | "none"

export interface BudgetCategoryFilters {
  type: BudgetTypeFilter
  search: string
  onlyWithSpent: boolean
}

/** Local month key (`YYYY-MM`) used by the budgets endpoint. */
export const monthKey = (date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`

/** Moves a `YYYY-MM` key by `delta` months, handling year boundaries. */
export function shiftMonthKey(key: string, delta: number): string {
  const [year, month] = key.split("-").map(Number)
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthKey()
  return monthKey(new Date(year, month - 1 + delta, 1))
}

/** Human label for a `YYYY-MM` key, e.g. "Diciembre de 2026". */
export function formatMonthKey(key: string): string {
  const [year, month] = key.split("-").map(Number)
  if (!Number.isFinite(year) || !Number.isFinite(month)) return key
  const label = new Date(year, month - 1, 1).toLocaleDateString("es-MX", {
    month: "long",
    year: "numeric",
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/**
 * Applies the category filters to the budget summary. Classification filters
 * whole groups; search filters categories inside each group and recalculates
 * the displayed total/share so the header still adds up.
 */
export function filterBudgetCategories(
  groups: BudgetCategoryGroup[],
  filters: BudgetCategoryFilters,
  totalSpent: number,
): BudgetCategoryGroup[] {
  const query = filters.search.trim().toLowerCase()

  return groups
    .filter((group) => {
      if (filters.type === "") return true
      if (filters.type === "none") return group.budgetType === null
      return group.budgetType === filters.type
    })
    .map((group) => {
      if (!query) return group
      const items = group.items.filter((item) =>
        item.category.toLowerCase().includes(query),
      )
      const total =
        Math.round(items.reduce((sum, item) => sum + item.spent, 0) * 100) / 100
      return {
        ...group,
        items,
        total,
        share:
          totalSpent > 0 ? Math.round((total / totalSpent) * 1000) / 10 : 0,
      }
    })
    .filter((group) =>
      query || filters.onlyWithSpent ? group.items.length > 0 : true,
    )
}
