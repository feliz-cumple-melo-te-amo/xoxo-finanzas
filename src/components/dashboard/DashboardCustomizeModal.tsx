import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw, X } from "lucide-react"
import {
  DASHBOARD_WIDGETS,
  moveDashboardWidget,
  toggleDashboardWidget,
  type DashboardWidget,
  type DashboardWidgetId,
} from "@/utils/dashboardLayout"

export default function DashboardCustomizeModal({
  open,
  layout,
  onChange,
  onReset,
  onClose,
}: {
  open: boolean
  layout: DashboardWidget[]
  onChange: (layout: DashboardWidget[]) => void
  onReset: () => void
  onClose: () => void
}) {
  if (!open) return null

  const metaFor = (id: DashboardWidgetId) => DASHBOARD_WIDGETS.find((w) => w.id === id)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: "var(--modal-backdrop)", backdropFilter: "blur(8px)" }}
      role="dialog"
      aria-modal="true"
      aria-label="Personalizar pantalla inicial"
    >
      <div
        className="glass animate-slide-up rounded-2xl p-5 sm:p-6 w-full max-w-lg max-h-[90dvh] overflow-y-auto"
        style={{ border: "1px solid rgba(124,58,237,0.25)" }}
      >
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-lg font-semibold">Personalizar pantalla inicial</h3>
          <button onClick={onClose} style={{ color: "var(--text-3)" }} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        <p className="text-xs mb-4" style={{ color: "var(--text-3)" }}>
          Reordena los bloques con las flechas y oculta los que no necesites. Tu diseño se guarda automáticamente.
        </p>

        <div className="flex flex-col gap-2">
          {layout.map((widget, index) => {
            const meta = metaFor(widget.id)
            return (
              <div
                key={widget.id}
                className="flex items-center gap-2 p-3 rounded-xl"
                style={{
                  background: "var(--card-subtle)",
                  border: "1px solid var(--border)",
                  opacity: widget.visible ? 1 : 0.55,
                }}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{meta?.label ?? widget.id}</p>
                  <p className="text-xs truncate" style={{ color: "var(--text-3)" }}>
                    {meta?.description}
                  </p>
                </div>
                <button
                  onClick={() => onChange(moveDashboardWidget(layout, widget.id, -1))}
                  disabled={index === 0}
                  className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30"
                  style={{ color: "var(--text-2)" }}
                  aria-label={`Subir ${meta?.label ?? widget.id}`}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  onClick={() => onChange(moveDashboardWidget(layout, widget.id, 1))}
                  disabled={index === layout.length - 1}
                  className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30"
                  style={{ color: "var(--text-2)" }}
                  aria-label={`Bajar ${meta?.label ?? widget.id}`}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  onClick={() => onChange(toggleDashboardWidget(layout, widget.id))}
                  className="p-1.5 rounded-lg hover:bg-white/10"
                  style={{ color: widget.visible ? "#06D6A0" : "var(--text-3)" }}
                  aria-label={widget.visible ? `Ocultar ${meta?.label ?? widget.id}` : `Mostrar ${meta?.label ?? widget.id}`}
                  aria-pressed={widget.visible}
                >
                  {widget.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
              </div>
            )
          })}
        </div>

        <div className="flex gap-3 mt-5">
          <button
            onClick={onReset}
            className="flex-1 py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-1.5"
            style={{ background: "var(--input-bg)", color: "var(--text-2)" }}
          >
            <RotateCcw size={14} /> Restablecer
          </button>
          <button
            onClick={onClose}
            className="btn-primary flex-1 py-3 rounded-xl text-sm font-semibold"
            style={{ color: "#FFFFFF" }}
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  )
}
