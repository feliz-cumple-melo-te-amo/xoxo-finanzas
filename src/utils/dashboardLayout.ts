export type DashboardWidgetId =
  | 'ai'
  | 'summary'
  | 'fixed'
  | 'reminders'
  | 'budget'
  | 'period'
  | 'charts'
  | 'recent'
  | 'goals'

export interface DashboardWidget {
  id: DashboardWidgetId
  visible: boolean
}

export interface DashboardWidgetMeta {
  id: DashboardWidgetId
  label: string
  description: string
}

export const DASHBOARD_WIDGETS: DashboardWidgetMeta[] = [
  { id: 'ai', label: 'Asistente de IA', description: 'Pregunta rápido y abre el chat con Finanzas IA' },
  { id: 'summary', label: 'Resumen financiero', description: 'Tarjetas de patrimonio, liquidez, deudas e inversiones' },
  { id: 'fixed', label: 'Gastos rápidos', description: 'Botones de acceso rápido' },
  { id: 'reminders', label: 'Recordatorios', description: 'Pagos y eventos próximos' },
  { id: 'budget', label: 'Presupuesto', description: 'Avance de la regla 50/30/20' },
  { id: 'period', label: 'Selector de periodo', description: 'Rango de fechas para las gráficas' },
  { id: 'charts', label: 'Gráficas', description: 'Categorías, cash flow, activos y rendimiento' },
  { id: 'recent', label: 'Transacciones recientes', description: 'Últimos movimientos registrados' },
  { id: 'goals', label: 'Metas de ahorro', description: 'Avance de tus metas principales' },
]

export const DEFAULT_DASHBOARD_LAYOUT: DashboardWidget[] = DASHBOARD_WIDGETS.map((w) => ({
  id: w.id,
  visible: true,
}))

const STORAGE_PREFIX = 'financeai.dashboardLayout'

export const layoutStorageKey = (userId?: number | string | null): string =>
  `${STORAGE_PREFIX}.${userId ?? 'anon'}`

/**
 * Normalizes a persisted layout: keeps known widgets, drops duplicates/unknown
 * ids and inserts any new widget that was added after the layout was saved at
 * its default position (so a layout saved before a widget existed still gets
 * it in a sensible place instead of at the very bottom).
 */
export function normalizeDashboardLayout(
  raw: unknown,
): DashboardWidget[] {
  const knownIds = new Set<DashboardWidgetId>(DASHBOARD_WIDGETS.map((w) => w.id))
  const result: DashboardWidget[] = []
  const seen = new Set<DashboardWidgetId>()

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue
      const id = (entry as { id?: unknown }).id
      if (typeof id !== 'string' || !knownIds.has(id as DashboardWidgetId)) continue
      if (seen.has(id as DashboardWidgetId)) continue
      seen.add(id as DashboardWidgetId)
      result.push({ id: id as DashboardWidgetId, visible: (entry as { visible?: unknown }).visible !== false })
    }
  }

  const defaultIndex = new Map<DashboardWidgetId, number>(
    DASHBOARD_WIDGETS.map((meta, index) => [meta.id, index]),
  )

  for (const meta of DASHBOARD_WIDGETS) {
    if (seen.has(meta.id)) continue
    const position = result.findIndex(
      (widget) => (defaultIndex.get(widget.id) ?? Number.MAX_SAFE_INTEGER) > defaultIndex.get(meta.id)!,
    )
    const widget: DashboardWidget = { id: meta.id, visible: true }
    if (position < 0) result.push(widget)
    else result.splice(position, 0, widget)
  }
  return result
}

export function loadDashboardLayout(userId?: number | string | null): DashboardWidget[] {
  try {
    const raw = localStorage.getItem(layoutStorageKey(userId))
    if (!raw) return DEFAULT_DASHBOARD_LAYOUT.map((w) => ({ ...w }))
    return normalizeDashboardLayout(JSON.parse(raw))
  } catch {
    return DEFAULT_DASHBOARD_LAYOUT.map((w) => ({ ...w }))
  }
}

export function saveDashboardLayout(
  layout: DashboardWidget[],
  userId?: number | string | null,
): void {
  try {
    localStorage.setItem(layoutStorageKey(userId), JSON.stringify(normalizeDashboardLayout(layout)))
  } catch {
    /* localStorage no disponible */
  }
}

export function moveDashboardWidget(
  layout: DashboardWidget[],
  id: DashboardWidgetId,
  direction: -1 | 1,
): DashboardWidget[] {
  const index = layout.findIndex((w) => w.id === id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= layout.length) return layout
  const next = layout.slice()
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export function toggleDashboardWidget(
  layout: DashboardWidget[],
  id: DashboardWidgetId,
): DashboardWidget[] {
  return layout.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w))
}
