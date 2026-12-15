import { useCallback, useEffect, useState } from "react"
import {
  BookOpen,
  Bus,
  Car,
  ChevronLeft,
  ChevronRight,
  Cigarette,
  Coffee,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  Heart,
  Home,
  PawPrint,
  Pencil,
  Pizza,
  Plus,
  Settings2,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  Utensils,
  Zap,
  Check,
  type LucideIcon,
} from "lucide-react"
import { createTransaction } from "@/api/transactions"
import {
  createFixedExpense,
  deleteFixedExpense,
  fetchFixedExpenses,
  reorderFixedExpenses,
  updateFixedExpense,
  type ApiFixedExpense,
  type FixedExpenseInput,
} from "@/api/fixedExpenses"
import type { ApiAccount } from "@/api/accounts"
import FixedExpenseFormModal from "@/components/dashboard/FixedExpenseFormModal"
import { fmt } from "@/utils/format"
import type { ShowToast } from "@/types"

const ICONS: Record<string, LucideIcon> = {
  coffee: Coffee,
  bus: Bus,
  cigarette: Cigarette,
  utensils: Utensils,
  shopping: ShoppingBag,
  zap: Zap,
  home: Home,
  car: Car,
  gamepad: Gamepad2,
  heart: Heart,
  pizza: Pizza,
  fuel: Fuel,
  smartphone: Smartphone,
  dumbbell: Dumbbell,
  book: BookOpen,
  paw: PawPrint,
  gift: Gift,
  tag: Tag,
  check: Check,
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export default function FixedExpenseButtons({
  accounts,
  showToast,
  onRegistered,
}: {
  accounts: ApiAccount[]
  showToast: ShowToast
  onRegistered: () => void
}) {
  const [items, setItems] = useState<ApiFixedExpense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [manage, setManage] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ApiFixedExpense | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const usableAccounts = accounts.filter((a) => a.type !== "credit" && a.is_active)

  const load = useCallback(async () => {
    try {
      const list = await fetchFixedExpenses()
      setItems(list)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar gastos rápidos")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleSave = async (data: FixedExpenseInput) => {
    if (editing) {
      await updateFixedExpense(editing.id, data)
      showToast("Gasto rápido actualizado", "success")
    } else {
      await createFixedExpense(data)
      showToast("Gasto rápido creado", "success")
    }
    await load()
  }

  const handleDelete = async (item: ApiFixedExpense) => {
    if (!window.confirm(`¿Eliminar el botón "${item.label}"?`)) return
    try {
      await deleteFixedExpense(item.id)
      showToast("Gasto rápido eliminado", "success")
      await load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Error al eliminar", "error")
    }
  }

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    const next = items.slice()
    ;[next[index], next[target]] = [next[target], next[index]]
    setItems(next)
    try {
      const saved = await reorderFixedExpenses(next.map((i) => i.id))
      setItems(saved)
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Error al reordenar", "error")
      await load()
    }
  }

  const handleRegister = async (item: ApiFixedExpense) => {
    if (busyId !== null) return
    setBusyId(item.id)
    try {
      const saved = await createTransaction({
        date: today(),
        description: item.description || item.label,
        amount: Number(item.amount),
        type: item.type === "income" ? "income" : "expense",
        category: item.category ?? "Otros",
        budget_type: item.budget_type ?? null,
        account_id: item.account_id ?? usableAccounts[0]?.id ?? null,
      })
      showToast(
        saved.merged
          ? `${item.label} sumado al grupo del mes (${saved.grouped ?? 2} movimientos)`
          : `${item.label} registrado: ${fmt(Number(item.amount))}`,
        "success",
      )
      onRegistered()
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Error al registrar", "error")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <div
        className="glass rounded-2xl p-5"
        style={{ border: "1px solid var(--glass-border)" }}
      >
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <div>
            <h3 className="text-base font-semibold">Gastos Rápidos</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>
              Toca un botón para registrar un movimiento rápido. 
            </p>
          </div>
          <div className="flex items-center gap-2">
            {manage && (
              <button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
                className="text-xs font-medium flex items-center gap-1 px-3 py-1.5 rounded-lg"
                style={{ background: "rgba(124,58,237,0.18)", color: "var(--text-2)" }}
              >
                <Plus size={14} /> Nuevo
              </button>
            )}
            <button
              onClick={() => setManage((v) => !v)}
              className="text-xs font-medium flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors hover:bg-white/10"
              style={{
                background: manage ? "rgba(124,58,237,0.18)" : "var(--input-bg)",
                color: manage ? "var(--text-2)" : "var(--text-2)",
              }}
            >
              {manage ? <Check size={14} /> : <Settings2 size={14} />}
              {manage ? "Listo" : "Administrar"}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs mb-3" style={{ color: "#EF4444" }}>
            {error}
          </p>
        )}

        {loading ? (
          <div className="py-8 flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-purple-600 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div
            className="rounded-xl p-5 text-center"
            style={{ background: "var(--card-subtle)", border: "1px dashed var(--border)" }}
          >
            <p className="text-sm" style={{ color: "var(--text-2)" }}>
              Aún no tienes botones de gastos rápidos.
            </p>
            <p className="text-xs mt-1 mb-3" style={{ color: "var(--text-3)" }}>
              Crea accesos como “Café”, “Cigarro” o “Transporte” para registrarlos con un toque.
            </p>
            <button
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
              className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              style={{ color: "#FFFFFF" }}
            >
              <Plus size={14} /> Crear primer gasto rápido
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {items.map((item, index) => {
              const Icon = ICONS[item.icon ?? "tag"] ?? Tag
              const color = item.color || "#7C3AED"
              const busy = busyId === item.id
              return (
                <div
                  key={item.id}
                  className="rounded-2xl p-3 flex flex-col gap-2 relative overflow-hidden"
                  style={{
                    background: `${color}12`,
                    border: `1px solid ${color}33`,
                  }}
                >
                  <button
                    onClick={() => {
                      if (!manage) void handleRegister(item)
                    }}
                    disabled={busy || manage}
                    className="text-left flex flex-col gap-2 rounded-xl focus:outline-none focus-visible:ring-2 disabled:cursor-default"
                    aria-label={manage ? item.label : `Registrar ${item.label} por ${fmt(Number(item.amount))}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: `${color}25` }}
                      >
                        {busy ? (
                          <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                        ) : (
                          <Icon size={20} style={{ color }} />
                        )}
                      </div>
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                        style={{
                          background: item.type === "income" ? "rgba(6,214,160,0.15)" : "rgba(255,255,255,0.08)",
                          color: item.type === "income" ? "#06D6A0" : "var(--text-3)",
                        }}
                      >
                        {item.type === "income" ? "Ingreso" : "Gasto"}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.label}</p>
                      <p className="text-base font-bold font-mono" style={{ color }}>
                        {fmt(Number(item.amount))}
                      </p>
                    </div>
                  </button>

                  {manage && (
                    <div className="flex items-center gap-1 pt-1" style={{ borderTop: "1px solid var(--input-bg)" }}>
                      <button
                        onClick={() => void handleMove(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30"
                        style={{ color: "var(--text-2)" }}
                        aria-label={`Mover ${item.label} a la izquierda`}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        onClick={() => void handleMove(index, 1)}
                        disabled={index === items.length - 1}
                        className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30"
                        style={{ color: "var(--text-2)" }}
                        aria-label={`Mover ${item.label} a la derecha`}
                      >
                        <ChevronRight size={14} />
                      </button>
                      <button
                        onClick={() => {
                          setEditing(item)
                          setFormOpen(true)
                        }}
                        className="p-1.5 rounded-lg hover:bg-white/10 ml-auto"
                        style={{ color: "var(--text-2)" }}
                        aria-label={`Editar ${item.label}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => void handleDelete(item)}
                        className="p-1.5 rounded-lg hover:bg-white/10"
                        style={{ color: "#F87171" }}
                        aria-label={`Eliminar ${item.label}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <FixedExpenseFormModal
        open={formOpen}
        item={editing}
        accounts={usableAccounts}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSave={handleSave}
      />
    </>
  )
}
