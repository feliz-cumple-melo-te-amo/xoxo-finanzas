import { describe, it, expect } from 'vitest';
import {
  appendOccurrence,
  dayOf,
  mergeOccurrences,
  monthBounds,
  normalizeOccurrences,
  parseOccurrences,
  reconcileOccurrences,
  sameDescription,
} from './transactionOccurrences';

describe('transactionOccurrences', () => {
  it('compares descriptions ignoring case and outer spaces', () => {
    expect(sameDescription('  Café ', 'CAFÉ')).toBe(true);
    expect(sameDescription('Café', 'Cafe')).toBe(false);
    expect(sameDescription('Café', 'Taxi')).toBe(false);
  });

  it('falls back to the row date/amount for historic rows', () => {
    expect(normalizeOccurrences({ date: '2026-12-01', amount: 12.5 })).toEqual([
      { date: '2026-12-01', amount: 12.5 },
    ]);
    expect(
      normalizeOccurrences({ date: new Date('2026-01-09T00:00:00Z'), amount: '20' }),
    ).toEqual([{ date: '2026-01-09', amount: 20 }]);
  });

  it('ignores malformed stored occurrences and sorts the rest', () => {
    const occurrences = normalizeOccurrences({
      date: '2026-12-01',
      amount: 10,
      consolidated_dates: [
        { date: '2026-12-15', amount: 20 },
        { date: 'nope', amount: 5 },
        null,
        { date: '2026-12-01', amount: 10 },
        { date: '2026-12-20', amount: 'x' },
      ],
    });
    expect(occurrences).toEqual([
      { date: '2026-12-01', amount: 10 },
      { date: '2026-12-15', amount: 20 },
    ]);
  });

  it('appends a movement and keeps duplicate dates', () => {
    const next = appendOccurrence([{ date: '2026-12-01', amount: 10 }], '2026-12-01', 5);
    expect(next).toEqual([
      { date: '2026-12-01', amount: 10 },
      { date: '2026-12-01', amount: 5 },
    ]);
  });

  it('merges the occurrences of every row in a manual consolidation', () => {
    const merged = mergeOccurrences([
      { date: '2026-12-15', amount: 20, consolidated_dates: null },
      {
        date: '2026-12-10',
        amount: 30,
        consolidated_dates: [{ date: '2026-12-10', amount: 30 }],
      },
    ]);
    expect(merged).toEqual([
      { date: '2026-12-10', amount: 30 },
      { date: '2026-12-15', amount: 20 },
    ]);
  });

  it('reconciles the latest occurrence with the new total', () => {
    const reconciled = reconcileOccurrences(
      [
        { date: '2026-12-01', amount: 10 },
        { date: '2026-12-05', amount: 10 },
        { date: '2026-12-09', amount: 10 },
      ],
      45,
      '2026-12-20',
    );
    expect(reconciled).toEqual([
      { date: '2026-12-01', amount: 10 },
      { date: '2026-12-05', amount: 10 },
      { date: '2026-12-20', amount: 25 },
    ]);
  });

  it('collapses the group when the total is smaller than one occurrence', () => {
    const reconciled = reconcileOccurrences(
      [
        { date: '2026-12-01', amount: 10 },
        { date: '2026-12-09', amount: 10 },
      ],
      5,
    );
    expect(reconciled).toEqual([{ date: '2026-12-09', amount: 5 }]);
  });

  it('keeps a single occurrence aligned with the total', () => {
    expect(reconcileOccurrences([{ date: '2026-12-01', amount: 10 }], 12.5)).toEqual([
      { date: '2026-12-01', amount: 12.5 },
    ]);
  });

  it('parses explicit occurrence payloads', () => {
    expect(parseOccurrences(undefined)).toBeNull();
    expect(parseOccurrences('nope')).toBeNull();
    expect(parseOccurrences([{ date: '2026-12-15', amount: 2 }, { date: 'bad', amount: 1 }])).toEqual([
      { date: '2026-12-15', amount: 2 },
    ]);
  });

  it('computes the month bounds used to find the group', () => {
    expect(monthBounds('2026-02-14')).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
      month: '2026-02',
    });
    expect(monthBounds('2026-12-31')).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
      month: '2026-12',
    });
  });

  it('normalizes Date values to a day', () => {
    expect(dayOf(new Date('2026-07-04T00:00:00Z'))).toBe('2026-07-04');
    expect(dayOf('2026-07-04T12:00:00Z')).toBe('2026-07-04');
    expect(dayOf(null)).toBe('');
  });
});
