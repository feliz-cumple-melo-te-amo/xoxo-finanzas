import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, Check, Layers, X } from "lucide-react"
import {
  consolidateTransactions,
  type ApiTransaction,
} from "@/api/transactions"
import type { ApiAccount } from "@/api/accounts"
import { fmt } from "@/utils/format"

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
  "Consolidado",
  "Otros",
]

const BUDGET_OPTIONS = [
  { value: "", label: "Sin clasificación" },
  { value: "need", label: "Necesidad" },
  { value: "want", label: "Deseo" },
  { value: "save", label: "Ahorro" },
]

const currentMonth = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

const fmtDate = (d: string) => {
  const dt = new Date(`${d.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(dt.getTime())) return d
  return dt.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })
}

const isEligible = (t: ApiTransaction): boolean => {
  if (!["expense", "income"].includes(t.type)) return false
  if (t.account_id == null) return false
  if (t.destination_account_id != null) return false
  if (t.debt_id || t.receivable_id || t.recurring_id || t.goal_id) return false
  return true
}

export default function ConsolidateModal({
  open,
  txns,
  accounts,
  onClose,
  onDone,
}: {
  open: boolean
  txns: ApiTransaction[]
  accounts: ApiAccount[]
  onClose: () => void
  onDone: () => void | Promise<void>
}) {
  const [month, setMonth] = useState(currentMonth)
  const [search, setSearch] = useState("")
  const [maxAmount, setMaxAmount] = useState("")
  const [selected, setSelected] = useState<number[]>([])
  const [description, setDescription] = useState("")
  const [date, setDate] = useState("")
  const [category, setCategory] = useState("Consolidado")
  const [budgetType, setBudgetType] = useState("")
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setMonth(currentMonth())
    setSearch("")
    setMaxAmount("")
    setSelected([])
    setDescription("")
    setDate("")
    setCategory("Consolidado")
    setBudgetType("")
    setConfirming(false)
    setError(null)
  }, [open])

  const candidates = useMemo(() => {
    const term = search.trim().toLowerCase()
    const cap = maxAmount ? Number(maxAmount) : null
    return txns
      .filter((t) => isEligible(t))
      .filter((t) => String(t.date ?? "").slice(0, 7) === month)
      .filter((t) =>
        !term
          ? true
          : `${t.description} ${t.category ?? ""}`.toLowerCase().includes(term),
      )
      .filter((t) => (cap == null || Number.isNaN(cap) ? true : Number(t.amount) <= cap))
      .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))
  }, [txns, month, search, maxAmount])

  const selectedRows = useMemo(
    () => txns.filter((t) => selected.includes(t.id)),
    [txns, selected],
  )

  const selectionType = selectedRows[0]?.type ?? null
  const selectionAccount = selectedRows[0]?.account_id ?? null

  const isCompatible = (t: ApiTransaction) => {
    if (selectedRows.length === 0) return true
    return t.type === selectionType && t.account_id === selectionAccount
  }

  const toggle = (t: ApiTransaction) => {
    setConfirming(false)
    setError(null)
    if (selected.includes(t.id)) {
      setSelected((ids) => ids.filter((id) => id !== t.id))
      return
    }
    if (!isCompatible(t)) {
      setError("Solo puedes agrupar movimientos del mismo tipo y la misma cuenta.")
      return
    }
    setSelected((ids) => [...ids, t.id])
  }

  const total = useMemo(
    () => Math.round((selectedRows.reduce((sum, t) => sum + Number(t.amount), 0) + Number.EPSILON) * 100) / 100,
    [selectedRows],
  )

  const commonCategory = useMemo(() => {
    if (selectedRows.length === 0) return "Consolidado"
    const first = selectedRows[0].category ?? "Consolidado"
    return selectedRows.every((t) => (t.category ?? "Consolidado") === first) ? first : "Consolidado"
  }, [selectedRows])

  const commonBudget = useMemo(() => {
    if (selectedRows.length === 0) return ""
    const first = selectedRows[0].budget_type ?? ""
    return selectedRows.every((t) => (t.budget_type ?? "") === first) ? first : ""
  }, [selectedRows])

  const latestDate = useMemo(() => {
    const days = selectedRows.map((t) => String(t.date ?? "").slice(0, 10)).filter(Boolean).sort()
    return days[days.length - 1] ?? ""
  }, [selectedRows])

  useEffect(() => {
    if (!open) return
    setCategory(commonCategory)
    setBudgetType(commonBudget)
    setDate(latestDate)
    setDescription(
      selectedRows.length >= 2
        ? `Consolidado de ${selectedRows.length} movimientos`
        : "",
    )
  }, [open, commonCategory, commonBudget, latestDate, selectedRows.length])

  const accountName = (id: number | null) =>
    id == null ? "—" : (accounts.find((a) => a.id === id)?.name ?? "—")

  const handleConfirm = async () => {
    if (selectedRows.length < 2) {
      setError("Selecciona al menos dos movimientos compatibles.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      const res = await consolidateTransactions({
        ids: selectedRows.map((t) => t.id),
        description: description.trim() || undefined,
        date: date || undefined,
        category: category || null,
        budget_type: budgetType || null,
      })
      await onDone()
      onClose()
      return res
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo consolidar")
      setConfirming(false)
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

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
      aria-label="Consolidar movimientos"
    >
      <div
        className="glass animate-slide-up rounded-2xl p-5 sm:p-6 w-full max-w-2xl max-h-[92dvh] overflow-y-auto"
        style={{ border: "1px solid rgba(124,58,237,0.25)" }}
      >
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <Layers size={18} style={{ color: "#A78BFA" }} />
            <h3 className="text-lg font-semibold">Agrupación mensual</h3>
          </div>
          <button onClick={onClose} style={{ color: "var(--text-3)" }} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        <p className="text-xs mb-4" style={{ color: "var(--text-3)" }}>
          Agrupa gastos pequeños o repetitivos del mes en un solo movimiento. Los originales se eliminan y el saldo total se conserva.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-xs mb-1" style={{ color: "var(--text-2)" }}>Mes</label>
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value)
                setSelected([])
                setConfirming(false)
              }}
              className="w-full px-3 py-2 rounded-xl text-xs"
              style={inputStyle}
            />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: "var(--text-2)" }}>Monto máximo</label>
            <input
              type="number"
              min="0"
              placeholder="Ej. 50"
              value={maxAmount}
              onChange={(e) => setMaxAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs font-mono"
              style={inputStyle}
            />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: "var(--text-2)" }}>Buscar</label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Descripción o categoría"
              className="w-full px-3 py-2 rounded-xl text-xs"
              style={inputStyle}
            />
          </div>
        </div>

        <div
          className="rounded-xl overflow-hidden mb-3"
          style={{ border: "1px solid var(--border)", maxHeight: "30dvh", overflowY: "auto" }}
        >
          {candidates.length === 0 ? (
            <p className="p-5 text-center text-xs" style={{ color: "var(--text-3)" }}>
              No hay movimientos agrupables con estos filtros.
            </p>
          ) : (
            candidates.map((t) => {
              const active = selected.includes(t.id)
              const compatible = isCompatible(t)
              const disabled = !active && !compatible
              return (
                <button
                  key={t.id}
                  onClick={() => toggle(t)}
                  disabled={disabled}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/5 disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{
                    borderBottom: "1px solid var(--border)",
                    background: active ? "rgba(124,58,237,0.12)" : undefined,
                  }}
                >
                  <span
                    className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0"
                    style={{
                      border: "1px solid var(--border)",
                      background: active ? "#7C3AED" : "transparent",
                    }}
                  >
                    {active && <Check size={11} color="#fff" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium truncate">{t.description}</p>
                    <p className="text-[11px] truncate" style={{ color: "var(--text-3)" }}>
                      {fmtDate(String(t.date ?? ""))} · {t.category ?? "Sin categoría"} · {accountName(t.account_id)}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p
                      className="text-xs font-mono font-semibold"
                      style={{ color: t.type === "income" ? "#06D6A0" : "#EF4444" }}
                    >
                      {t.type === "income" ? "+" : "−"}{fmt(Number(t.amount))}
                    </p>
                    <p className="text-[11px]" style={{ color: "var(--text-3)" }}>
                      {t.type === "income" ? "Ingreso" : "Gasto"}
                    </p>
                  </div>
                </button>
              )
            })
          )}
        </div>

        {selectedRows.length > 0 && (
          <>
            <div
              className="flex items-center justify-between p-3 rounded-xl mb-3 text-xs"
              style={{ background: "rgba(124,58,237,0.1)", border: "1px solid rgba(124,58,237,0.25)" }}
            >
              <span>
                {selectedRows.length} movimiento(s) · {accountName(selectionAccount)} ·{" "}
                {selectionType === "income" ? "Ingresos" : "Gastos"}
              </span>
              <span className="font-mono font-bold" style={{ color: "#A78BFA" }}>{fmt(total)}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
              <div className="sm:col-span-2">
                <label className="block text-xs mb-1" style={{ color: "var(--text-2)" }}>
                  Descripción del movimiento consolidado
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ej. Transporte del mes"
                  maxLength={120}
                  className="w-full px-3 py-2 rounded-xl text-xs"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: "var(--text-2)" }}>Fecha</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: "var(--text-2)" }}>Categoría</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs"
                  style={selectStyle}
                >
                  {[...new Set([category, ...CATEGORIES])].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: "var(--text-2)" }}>Clasificación</label>
                <select
                  value={budgetType}
                  onChange={(e) => setBudgetType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs"
                  style={selectStyle}
                >
                  {BUDGET_OPTIONS.map((o) => (
                    <option key={o.value || "none"} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        {error && <p className="text-xs mb-3" style={{ color: "#EF4444" }}>{error}</p>}

        {confirming ? (
          <div
            className="rounded-xl p-3 mb-3"
            style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.3)" }}
          >
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} style={{ color: "#F59E0B", flexShrink: 0, marginTop: 1 }} />
              <div className="text-xs" style={{ color: "var(--text-2)" }}>
                <p className="font-medium" style={{ color: "#F59E0B" }}>Confirmar consolidación</p>
                <p className="mt-1">
                  Se reemplazarán {selectedRows.length} movimientos por uno solo de {fmt(total)}.
                  Esta acción no se puede deshacer y conserva el saldo de la cuenta.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl text-sm font-medium"
            style={{ background: "var(--input-bg)", color: "var(--text-2)" }}
          >
            Cancelar
          </button>
          {!confirming ? (
            <button
              onClick={() => {
                if (selectedRows.length < 2) {
                  setError("Selecciona al menos dos movimientos compatibles.")
                  return
                }
                setError(null)
                setConfirming(true)
              }}
              disabled={selectedRows.length < 2}
              className="btn-primary flex-1 py-3 rounded-xl text-sm font-semibold disabled:opacity-40"
            >
              Consolidar ({selectedRows.length})
            </button>
          ) : (
            <button
              onClick={() => void handleConfirm()}
              disabled={saving}
              className="flex-1 py-3 rounded-xl text-sm font-semibold disabled:opacity-50"
              style={{ background: "#F59E0B", color: "#1a1a2e" }}
            >
              {saving ? "Consolidando…" : "Sí, consolidar movimientos"}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
