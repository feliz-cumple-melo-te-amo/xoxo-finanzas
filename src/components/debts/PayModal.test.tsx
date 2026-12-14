import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import PayModal from "./PayModal"
import type { ApiAccount } from "@/api/accounts"

const accounts = [{ id: 1, name: "Débito" } as ApiAccount]

describe("PayModal (registro de cobro)", () => {
  it("uses theme tokens for the note so light mode stays readable (BUG-06)", () => {
    render(
      <PayModal
        open
        title="Cobrar a Ana"
        note="El cobro se registra como un ingreso en la cuenta seleccionada."
        accounts={accounts}
        requireAccount
        submitLabel="Registrar Cobro"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    const note = screen.getByText(/El cobro se registra/)
    const style = note.getAttribute("style") ?? ""

    expect(style).toContain("var(--note-bg)")
    expect(style).toContain("var(--note-text)")
    expect(style).not.toContain("#C4B5FD")
  })
})
