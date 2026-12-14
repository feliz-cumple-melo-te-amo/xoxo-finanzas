import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import Header from "./Header"
import type { NotificationsController } from "@/hooks/useNotifications"

const notifs: NotificationsController = {
  open: false,
  toggle: vi.fn(),
  close: vi.fn(),
  enabled: false,
  unreadCount: 0,
  reminders: [],
  loading: false,
  markAllRead: vi.fn(),
} as unknown as NotificationsController

describe("Header", () => {
  it("reserves the notch safe area without squeezing the toolbar (BUG-05)", () => {
    render(
      <Header
        onToggleSidebar={vi.fn()}
        onOpenMenu={vi.fn()}
        darkMode
        onToggleDark={vi.fn()}
        hideAmounts={false}
        onToggleHideAmounts={vi.fn()}
        notifs={notifs}
        onNavigate={vi.fn()}
      />,
    )

    const header = screen.getByRole("banner")
    const style = header.getAttribute("style") ?? ""

    // Height must grow with the inset; using only padding shrank the row.
    expect(style).toContain("calc(3.5rem + env(safe-area-inset-top))")
    expect(style).toContain("env(safe-area-inset-left)")
    expect(style).toContain("env(safe-area-inset-right)")
  })
})
