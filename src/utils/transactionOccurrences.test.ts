import { describe, expect, it } from 'vitest'
import {
  formatOccurrenceDate,
  groupedDatesLabel,
  groupedMovementLabel,
  isGroupedTransaction,
  transactionOccurrences,
} from './transactionOccurrences'

const base = { date: '2026-12-15', amount: 100 }

describe('transactionOccurrences', () => {
  it('falls back to the row date and amount for legacy transactions', () => {
    expect(transactionOccurrences(base)).toEqual([{ date: '2026-12-15', amount: 100 }])
    expect(transactionOccurrences({ ...base, consolidated_dates: null })).toEqual([
      { date: '2026-12-15', amount: 100 },
    ])
    expect(isGroupedTransaction(base)).toBe(false)
  })

  it('reads and sorts the stored movements', () => {
    const occurrences = transactionOccurrences({
      ...base,
      consolidated_dates: [
        { date: '2026-12-15', amount: 20 },
        { date: '2026-12-01', amount: 10 },
      ],
    })
    expect(occurrences).toEqual([
      { date: '2026-12-01', amount: 10 },
      { date: '2026-12-15', amount: 20 },
    ])
    expect(isGroupedTransaction({ ...base, consolidated_dates: occurrences })).toBe(true)
  })

  it('ignores malformed stored movements', () => {
    const occurrences = transactionOccurrences({
      ...base,
      consolidated_dates: [{ date: 'nope', amount: 10 }, { date: '2026-12-02', amount: 5 }],
    })
    expect(occurrences).toEqual([{ date: '2026-12-02', amount: 5 }])
  })

  it('labels the number of grouped movements', () => {
    expect(groupedMovementLabel(base)).toBe('1 movimiento')
    expect(
      groupedMovementLabel({
        ...base,
        consolidated_dates: [
          { date: '2026-12-01', amount: 10 },
          { date: '2026-12-15', amount: 20 },
        ],
      }),
    ).toBe('2 movimientos')
  })

  it('formats the dates of the group', () => {
    expect(formatOccurrenceDate('2026-12-01')).toBe('01 dic 26')
    expect(
      groupedDatesLabel({
        ...base,
        consolidated_dates: [
          { date: '2026-12-15', amount: 20 },
          { date: '2026-12-01', amount: 10 },
        ],
      }),
    ).toBe('01 dic 26 · 15 dic 26')
  })
})
