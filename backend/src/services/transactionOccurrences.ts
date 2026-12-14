import type { TransactionOccurrence } from '../models/Transaction';

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

/** Normalizes a Date/string value to a `YYYY-MM-DD` day. */
export function dayOf(value: unknown): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  }
  return String(value ?? '').slice(0, 10);
}

const isValidDay = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value);

const normalizeDescription = (value: unknown): string =>
  String(value ?? '').trim().toLowerCase();

/** Case-insensitive, trimmed comparison used by automatic grouping. */
export const sameDescription = (a: unknown, b: unknown): boolean =>
  normalizeDescription(a) === normalizeDescription(b);

/**
 * Reads the stored occurrences of a row. Historic rows have no metadata, so
 * they fall back to a single occurrence with their own date and amount.
 */
export function normalizeOccurrences(input: {
  date?: unknown;
  amount?: unknown;
  consolidated_dates?: unknown;
}): TransactionOccurrence[] {
  const raw = input.consolidated_dates;
  const parsed: TransactionOccurrence[] = [];

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue;
      const date = dayOf((entry as { date?: unknown }).date);
      const amount = round2(Number((entry as { amount?: unknown }).amount));
      if (!isValidDay(date) || !Number.isFinite(amount) || amount < 0) continue;
      parsed.push({ date, amount });
    }
  }

  if (parsed.length > 0) {
    return parsed.sort((a, b) => a.date.localeCompare(b.date));
  }

  const fallbackDate = dayOf(input.date);
  const fallbackAmount = round2(Number(input.amount));
  return [
    {
      date: isValidDay(fallbackDate) ? fallbackDate : '',
      amount: Number.isFinite(fallbackAmount) ? fallbackAmount : 0,
    },
  ];
}

/** Adds one movement to the group, keeping duplicate dates if they happen. */
export function appendOccurrence(
  occurrences: TransactionOccurrence[],
  date: string,
  amount: number,
): TransactionOccurrence[] {
  return [...occurrences, { date: dayOf(date), amount: round2(amount) }].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

/** Combines the occurrences of every row selected in the manual consolidation. */
export function mergeOccurrences(
  rows: Array<{
    date?: unknown;
    amount?: unknown;
    consolidated_dates?: unknown;
  }>,
): TransactionOccurrence[] {
  return rows
    .flatMap((row) => normalizeOccurrences(row))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Keeps the occurrence detail coherent when the user edits a grouped row.
 * The latest occurrence absorbs the difference so the sum always matches the
 * new total; if the new total is smaller than the other occurrences, the
 * group is collapsed into a single occurrence.
 */
export function reconcileOccurrences(
  occurrences: TransactionOccurrence[],
  total: number,
  newDate?: string,
): TransactionOccurrence[] {
  if (occurrences.length === 0) {
    const date = dayOf(newDate);
    return [{ date: isValidDay(date) ? date : '', amount: round2(total) }];
  }

  const next = occurrences.map((occurrence) => ({ ...occurrence }));
  const targetDate = dayOf(newDate);

  if (isValidDay(targetDate)) {
    let latestIndex = 0;
    for (let i = 1; i < next.length; i += 1) {
      if (next[i].date >= next[latestIndex].date) latestIndex = i;
    }
    next[latestIndex] = { ...next[latestIndex], date: targetDate };
  }

  const roundedTotal = round2(total);
  if (next.length > 1) {
    const others = round2(
      next.slice(0, -1).reduce((sum, occurrence) => sum + occurrence.amount, 0),
    );
    const rest = round2(roundedTotal - others);
    if (rest > 0) {
      next[next.length - 1] = { ...next[next.length - 1], amount: rest };
    } else {
      const latest = next.map((occurrence) => occurrence.date).sort().pop() ?? '';
      return [{ date: latest, amount: roundedTotal }];
    }
  } else {
    next[0] = { ...next[0], amount: roundedTotal };
  }

  return next.sort((a, b) => a.date.localeCompare(b.date));
}

/** Validates an explicit `consolidated_dates` payload from the API. */
export function parseOccurrences(value: unknown): TransactionOccurrence[] | null {
  if (value === undefined || value === null) return null;
  if (!Array.isArray(value)) return null;

  const parsed: TransactionOccurrence[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const date = dayOf((entry as { date?: unknown }).date);
    const amount = round2(Number((entry as { amount?: unknown }).amount));
    if (!isValidDay(date) || !Number.isFinite(amount) || amount < 0) continue;
    parsed.push({ date, amount });
  }
  return parsed.sort((a, b) => a.date.localeCompare(b.date));
}

/** First and last day of the month for a `YYYY-MM-DD` value. */
export function monthBounds(date: unknown): { start: string; end: string; month: string } {
  const day = dayOf(date);
  const month = isValidDay(day) ? day.slice(0, 7) : dayOf(new Date()).slice(0, 7);
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, '0')}`,
    month,
  };
}
