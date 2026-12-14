import type { ApiTransaction, TransactionOccurrence } from '@/api/transactions'

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const dayOf = (value: unknown): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10)
  }
  return String(value ?? '').slice(0, 10)
}

const isValidDay = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value)

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100

export type OccurrenceSource = Pick<ApiTransaction, 'date' | 'amount' | 'consolidated_dates'>

/**
 * FEAT-04: reads the movements grouped in a transaction. Rows created before
 * the feature (or with automatic grouping disabled) fall back to a single
 * occurrence built from their own date and amount.
 */
export function transactionOccurrences(t: OccurrenceSource): TransactionOccurrence[] {
  const raw = t.consolidated_dates
  if (Array.isArray(raw)) {
    const parsed: TransactionOccurrence[] = []
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue
      const date = dayOf(entry.date)
      const amount = round2(Number(entry.amount))
      if (!isValidDay(date) || !Number.isFinite(amount) || amount < 0) continue
      parsed.push({ date, amount })
    }
    if (parsed.length > 0) return parsed.sort((a, b) => a.date.localeCompare(b.date))
  }

  const date = dayOf(t.date)
  const amount = round2(Number(t.amount))
  return [{ date: isValidDay(date) ? date : '', amount: Number.isFinite(amount) ? amount : 0 }]
}

/** True when the row accumulates more than one movement. */
export function isGroupedTransaction(t: OccurrenceSource): boolean {
  return transactionOccurrences(t).length > 1
}

/** "3 movimientos" / "2 movimientos". */
export function groupedMovementLabel(t: OccurrenceSource): string {
  const count = transactionOccurrences(t).length
  return `${count} ${count === 1 ? 'movimiento' : 'movimientos'}`
}

/** "01 dic 26 · 15 dic 26" (chronological order). */
export function formatOccurrenceDate(value: string): string {
  const day = dayOf(value)
  if (!isValidDay(day)) return value
  const [year, month, date] = day.split('-')
  const monthLabel = MONTHS[Number(month) - 1] ?? month
  return `${date} ${monthLabel} ${year.slice(2)}`
}

/** Dates of every grouped movement, ready for a tooltip or detail line. */
export function groupedDatesLabel(t: OccurrenceSource): string {
  return transactionOccurrences(t)
    .map((occurrence) => formatOccurrenceDate(occurrence.date))
    .join(' · ')
}
