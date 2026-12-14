import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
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

  it("opens the profile tooltip with account details and actions (FEAT-03)", async () => {
    const onLogout = vi.fn()
    const onNavigate = vi.fn()
    const user = userEvent.setup()

    render(
      <Header
        onToggleSidebar={vi.fn()}
        onOpenMenu={vi.fn()}
        darkMode
        onToggleDark={vi.fn()}
        hideAmounts={false}
        onToggleHideAmounts={vi.fn()}
        userName="Ana"
        userEmail="ana@example.com"
        notifs={notifs}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />,
    )

    await user.click(screen.getByRole("button", { name: "Menú de perfil" }))

    expect(screen.getByText("ana@example.com")).toBeInTheDocument()
    await user.click(screen.getByRole("menuitem", { name: /personalizar perfil/i }))
    expect(onNavigate).toHaveBeenCalledWith("settings")

    await user.click(screen.getByRole("button", { name: "Menú de perfil" }))
    await user.click(screen.getByRole("menuitem", { name: /cerrar sesión/i }))
    expect(onLogout).toHaveBeenCalled()
  })
})
