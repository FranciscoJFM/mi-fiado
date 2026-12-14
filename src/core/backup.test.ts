import { describe, expect, it } from 'vitest'
import { createBackup, parseBackup } from './backup'
import type { Commitment, Transaction } from '../types'

describe('respaldo de datos', () => {
  const transactions: Transaction[] = [{ id: 'm1', kind: 'expense', name: 'Despensa', amount: 25000, date: '2026-12-08' }]
  const commitments: Commitment[] = [{ id: 'pago-renta', name: 'Renta', amount: 100000, date: '2026-12-20', icon: 'other', recurrence: 'monthly' }]

  it('exporta y restaura perfil, movimientos y pagos recurrentes', () => {
    const backup = createBackup(transactions, commitments, { name: 'Francisco' })
    expect(parseBackup(JSON.stringify(backup))).toEqual({ transactions, commitments, profile: { name: 'Francisco' } })
  })

  it('acepta el formato anterior sin perfil', () => {
    const previous = { format: 'mi-quincena-backup', version: 1, transactions, commitments }
    expect(parseBackup(JSON.stringify(previous))).toEqual({ transactions, commitments, profile: { name: '' } })
  })

  it('rechaza archivos que no son respaldos válidos', () => {
    expect(() => parseBackup('{"format":"otro","version":1}')).toThrow('compatible')
  })
})
