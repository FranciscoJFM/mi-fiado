import { describe, expect, it } from 'vitest'
import { getPeriod, summarizePeriod } from './periods'
import type { Commitment, Transaction } from '../types'

describe('resúmenes por quincena', () => {
  const transactions: Transaction[] = [
    { id: 'g1', kind: 'expense', name: 'Comida', amount: 12500, date: '2026-12-08' },
    { id: 'g2', kind: 'expense', name: 'Transporte', amount: 6000, date: '2026-12-18' },
    { id: 'i1', kind: 'income', name: 'Nómina', amount: 50000, date: '2027-01-03' },
  ]
  const commitments: Commitment[] = [
    { id: 'c1', name: 'Internet', amount: 4000, date: '2026-12-12', icon: 'other' },
    { id: 'c2', name: 'Renta', amount: 12000, date: '2026-12-20', icon: 'other' },
  ]

  it('mantiene cada movimiento y compromiso en las fechas de su quincena', () => {
    const firstHalf = summarizePeriod(transactions, commitments, getPeriod('2026-12', 1))
    const secondHalf = summarizePeriod(transactions, commitments, getPeriod('2026-12', 2))
    const nextMonth = summarizePeriod(transactions, commitments, getPeriod('2027-01', 1))

    expect(firstHalf.paid).toBe(12500)
    expect(firstHalf.pending).toBe(4000)
    expect(secondHalf.paid).toBe(6000)
    expect(secondHalf.pending).toBe(12000)
    expect(nextMonth.paid).toBe(0)
    expect(nextMonth.pending).toBe(0)
    expect(nextMonth.income).toBe(50000)
  })
})
