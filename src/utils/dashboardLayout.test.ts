import { describe, it, expect, beforeEach } from "vitest"
import {
  DEFAULT_DASHBOARD_LAYOUT,
  layoutStorageKey,
  loadDashboardLayout,
  moveDashboardWidget,
  normalizeDashboardLayout,
  saveDashboardLayout,
  toggleDashboardWidget,
} from "./dashboardLayout"

beforeEach(() => {
  localStorage.clear()
})

describe("dashboard layout", () => {
  it("normalizes persisted layouts and inserts new widgets at their default position", () => {
    const layout = normalizeDashboardLayout([
      { id: "goals", visible: false },
      { id: "summary", visible: true },
      { id: "unknown", visible: true },
      { id: "goals", visible: true },
    ])

    // The AI assistant is new and defaults to the first slot; layouts saved
    // before it existed should still get it at the top instead of the bottom.
    expect(layout[0]).toEqual({ id: "ai", visible: true })
    expect(layout[layout.length - 1]).toEqual({ id: "summary", visible: true })
    expect(layout.find((w) => w.id === "goals")?.visible).toBe(false)
    expect(layout).toHaveLength(DEFAULT_DASHBOARD_LAYOUT.length)
    expect(layout.filter((w) => w.id === "goals")).toHaveLength(1)
  })

  it("treats the AI assistant as a regular customizable widget", () => {
    expect(DEFAULT_DASHBOARD_LAYOUT[0].id).toBe("ai")

    const hidden = toggleDashboardWidget(DEFAULT_DASHBOARD_LAYOUT, "ai")
    expect(hidden.find((w) => w.id === "ai")?.visible).toBe(false)

    const moved = moveDashboardWidget(DEFAULT_DASHBOARD_LAYOUT, "ai", 1)
    expect(moved[0].id).toBe("summary")
    expect(moved[1].id).toBe("ai")
  })

  it("falls back to defaults for invalid JSON", () => {
    localStorage.setItem(layoutStorageKey(7), "not-json")
    const layout = loadDashboardLayout(7)
    expect(layout.map((w) => w.id)).toEqual(DEFAULT_DASHBOARD_LAYOUT.map((w) => w.id))
  })

  it("persists the layout per user", () => {
    const next = moveDashboardWidget(DEFAULT_DASHBOARD_LAYOUT, "goals", -1)
    saveDashboardLayout(next, 42)

    const loaded = loadDashboardLayout(42)
    expect(loaded[loaded.length - 2].id).toBe("goals")
    expect(loadDashboardLayout(43).map((w) => w.id)).toEqual(
      DEFAULT_DASHBOARD_LAYOUT.map((w) => w.id),
    )
  })

  it("moves widgets without leaving their bounds", () => {
    const first = DEFAULT_DASHBOARD_LAYOUT[0].id
    expect(moveDashboardWidget(DEFAULT_DASHBOARD_LAYOUT, first, -1)).toBe(DEFAULT_DASHBOARD_LAYOUT)
    const last = DEFAULT_DASHBOARD_LAYOUT[DEFAULT_DASHBOARD_LAYOUT.length - 1].id
    expect(moveDashboardWidget(DEFAULT_DASHBOARD_LAYOUT, last, 1)).toBe(DEFAULT_DASHBOARD_LAYOUT)
  })

  it("toggles visibility", () => {
    const next = toggleDashboardWidget(DEFAULT_DASHBOARD_LAYOUT, "charts")
    expect(next.find((w) => w.id === "charts")?.visible).toBe(false)
    expect(toggleDashboardWidget(next, "charts").find((w) => w.id === "charts")?.visible).toBe(true)
  })
})
