import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { fmt } from "@/utils/format"
import type { AccountActivityPoint } from "@/utils/dashboardCalc"

type TooltipPayload = {
  dataKey?: string
  name?: string
  value?: number
  color?: string
  payload?: AccountActivityPoint
}

function AccountTooltip({ active, payload, label }: {
  active?: boolean
  payload?: TooltipPayload[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  return (
    <div className="glass px-3 py-2 rounded-lg text-xs max-w-[220px]">
      <p className="mb-1" style={{ color: "var(--text-3)" }}>{label}</p>
      <p className="font-mono font-medium" style={{ color: "#A78BFA" }}>
        {row?.movimientos ?? 0} movimiento(s)
      </p>
      <p className="font-mono" style={{ color: "#06D6A0" }}>Ingresos: {fmt(row?.ingresos ?? 0)}</p>
      <p className="font-mono" style={{ color: "#EF4444" }}>Gastos: {fmt(row?.gastos ?? 0)}</p>
      <p className="font-mono font-medium" style={{ color: (row?.flujo ?? 0) >= 0 ? "#06D6A0" : "#EF4444" }}>
        Flujo: {fmt(row?.flujo ?? 0)}
      </p>
    </div>
  )
}

export default function AccountActivityChart({ data }: { data: AccountActivityPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-sm" style={{ color: "var(--text-3)" }}>
        Sin movimientos en el periodo.
      </div>
    )
  }

  const height = Math.max(220, data.length * 38 + 40)

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 12 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--badge-bg)" horizontal={false} />
        <XAxis
          type="number"
          allowDecimals={false}
          tick={{ fill: "var(--text-3)", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="account"
          width={92}
          tick={{ fill: "var(--text-3)", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(value: string) => (value.length > 12 ? `${value.slice(0, 11)}…` : value)}
        />
        <Tooltip content={<AccountTooltip />} cursor={{ fill: "var(--input-bg)" }} />
        <Bar
          dataKey="movimientos"
          name="Movimientos"
          fill="#8B5CF6"
          radius={[0, 4, 4, 0]}
          barSize={14}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
