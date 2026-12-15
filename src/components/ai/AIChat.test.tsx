import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import AIChat from "./AIChat"

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("AIChat", () => {
  it("muestra el aviso de sección no disponible", () => {
    render(<AIChat />)

    expect(
      screen.getByText(/Actualmente esta sección no está disponible\. Continuamos trabajando en ella\./),
    ).toBeTruthy()
  })

  it("usa texto blanco en los mensajes del usuario", async () => {
    vi.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<AIChat />)

    await user.type(screen.getByPlaceholderText("Escribe un mensaje..."), "Hola")
    await user.keyboard("{Enter}")

    const message = screen.getByText("Hola")
    expect(message.getAttribute("style")).toContain("color: rgb(255, 255, 255)")
  })
})
