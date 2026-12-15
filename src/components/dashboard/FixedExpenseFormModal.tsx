import { useEffect, useState } from "react"
import { X } from "lucide-react"
import type { ApiAccount } from "@/api/accounts"
import type { ApiFixedExpense, FixedExpenseInput } from "@/api/fixedExpenses"

const CATEGORIES = [
  "Comida",
  "Transporte",
  "Vivienda",
  "Salud",
  "Educación",
  "Entretenimiento",
  "Suscripciones",
  "Servicios",
  "Compras",
  "Ropa",
  "Otros",
]

export const BUDGET_OPTIONS = [
  { value: "", label: "Sin clasificar" },
  { value: "need", label: "Necesidad (50%)" },
  { value: "want", label: "Deseo (30%)" },
  { value: "save", label: "Ahorro (20%)" },
]

export const FIXED_ICON_OPTIONS = [
  { value: "coffee", label: "Café" },
  { value: "bus", label: "Transporte" },
  { value: "cigarette", label: "Cigarro" },
  { value: "utensils", label: "Comida" },
  { value: "shopping", label: "Compras" },
  { value: "zap", label: "Servicios" },
  { value: "home", label: "Hogar" },
  { value: "car", label: "Auto" },
  { value: "gamepad", label: "Ocio" },
  { value: "heart", label: "Salud" },
  { value: "pizza", label: "Antojo" },
  { value: "fuel", label: "Gasolina" },
  { value: "smartphone", label: "Teléfono" },
  { value: "dumbbell", label: "Gym" },
  { value: "book", label: "Educación" },
  { value: "paw", label: "Mascota" },
  { value: "gift", label: "Regalo" },
  { value: "tag", label: "General" },
]

export const FIXED_COLOR_OPTIONS = [
  "#F59E0B",
  "#EF4444",
  "#7C3AED",
  "#06D6A0",
  "#3B82F6",
  "#EC4899",
  "#14B8A6",
  "#F97316",
]

export default function FixedExpenseFormModal({
  open,
  item,
  accounts,
  onClose,
  onSave,
}: {
  open: boolean
  item: ApiFixedExpense | null
  accounts: ApiAccount[]
  onClose: () => void
  onSave: (data: FixedExpenseInput) => Promise<void> | void
}) {
  const [label, setLabel] = useState("")
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState("")
  const [type, setType] = useState<"expense" | "income">("expense")
  const [category, setCategory] = useState("Otros")
  const [budgetType, setBudgetType] = useState("")
  const [accountId, setAccountId] = useState<string>("")
  const [icon, setIcon] = useState("tag")
  const [color, setColor] = useState(FIXED_COLOR_OPTIONS[0])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setLabel(item?.label ?? "")
    setDescription(item?.description ?? "")
    setAmount(item ? String(Number(item.amount)) : "")
    setType(item?.type === "income" ? "income" : "expense")
    setCategory(item?.category ?? "Otros")
    setBudgetType(item?.budget_type ?? "")
    setAccountId(item?.account_id != null ? String(item.account_id) : accounts[0]?.id != null ? String(accounts[0].id) : "")
    setIcon(item?.icon ?? "tag")
    setColor(item?.color ?? FIXED_COLOR_OPTIONS[0])
  }, [open, item, accounts])

  if (!open) return null

  const handleSave = async () => {
    if (!label.trim()) {
      setError("El nombre del botón es obligatorio")
      return
    }
    if (!description.trim()) {
      setError("La descripción de la transacción es obligatoria")
      return
    }
    if (!amount || Number(amount) <= 0) {
      setError("El monto debe ser mayor a 0")
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave({
        label: label.trim(),
        description: description.trim(),
        amount: Math.round(Number(amount) * 100) / 100,
        type,
        category: category || null,
        budget_type: budgetType || null,
        account_id: accountId ? Number(accountId) : null,
        icon,
        color,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el gasto rápido")
    } finally {
      setSaving(false)
    }
  }

  const inputStyle = {
    background: "var(--input-bg)",
    border: "1px solid var(--input-border)",
    color: "var(--text-1)",
  }
  const selectStyle = {
    background: "var(--input-bg-select)",
    border: "1px solid var(--input-border)",
    color: "var(--text-1)",
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: "var(--modal-backdrop)", backdropFilter: "blur(8px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={item ? "Editar gasto rápido" : "Nuevo gasto rápido"}
    >
      <div
        className="glass animate-slide-up rounded-2xl p-5 sm:p-6 w-full max-w-lg max-h-[90dvh] overflow-y-auto"
        style={{ border: "1px solid rgba(124,58,237,0.2)" }}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">{item ? "Editar gasto rápido" : "Nuevo gasto rápido"}</h3>
          <button onClick={onClose} style={{ color: "var(--text-3)" }} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className="flex gap-2 mb-4">
          {(["expense", "income"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className="flex-1 py-2 rounded-xl text-sm font-medium transition-all"
              style={
                type === t
                  ? { background: t === "expense" ? "#EF4444" : "#06D6A0", color: "#fff" }
                  : { background: "var(--input-bg)", color: "var(--text-2)" }
              }
            >
              {t === "expense" ? "Gasto" : "Ingreso"}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-2)" }}>
                Nombre del botón
              </label>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Café"
                maxLength={60}
                className="w-full px-4 py-3 rounded-xl text-sm"
                style={inputStyle}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-2)" }}>
                Monto
              </label>
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                type="number"
                min="0"
                step="0.01"
                className="w-full px-4 py-3 rounded-xl text-sm font-mono"
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-2)" }}>
              Descripción de la transacción
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Café en Starbucks"
              maxLength={200}
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={inputStyle}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-2)" }}>
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm"
                style={selectStyle}
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-2)" }}>
                Clasificación
              </label>
              <select
                value={budgetType}
                onChange={(e) => setBudgetType(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm"
                style={selectStyle}
              >
                {BUDGET_OPTIONS.map((o) => (
                  <option key={o.value || "none"} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-2)" }}>
              Cuenta
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={selectStyle}
            >
              <option value="">Sin cuenta</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-xs font-medium mb-1" style={{ color: "var(--text-2)" }}>Icono</p>
            <div className="flex flex-wrap gap-1.5">
              {FIXED_ICON_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setIcon(o.value)}
                  className="px-2.5 py-1.5 rounded-lg text-xs"
                  style={
                    icon === o.value
                      ? { background: "rgba(124,58,237,0.22)", color: "var(--note-text)", border: "1px solid rgba(124,58,237,0.4)" }
                      : { background: "var(--input-bg)", color: "var(--text-2)", border: "1px solid var(--input-border)" }
                  }
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium mb-1" style={{ color: "var(--text-2)" }}>Color</p>
            <div className="flex flex-wrap gap-2">
              {FIXED_COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className="w-8 h-8 rounded-full"
                  style={{
                    background: c,
                    outline: color === c ? "2px solid var(--text-1)" : "none",
                    outlineOffset: 2,
                  }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>
        </div>

        {error && <p className="text-xs mt-3" style={{ color: "#EF4444" }}>{error}</p>}

        <div className="flex gap-3 mt-5">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl text-sm font-medium"
            style={{ background: "var(--input-bg)", color: "var(--text-2)" }}
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="btn-primary flex-1 py-3 rounded-xl text-sm font-semibold disabled:opacity-50"
            style={{ color: "#FFFFFF" }}
          >
            {saving ? "Guardando…" : item ? "Guardar cambios" : "Crear botón"}
          </button>
        </div>
      </div>
    </div>
  )
}
