import { describe, expect, it } from 'vitest'
import { survivalMonths, toCents } from './money'

describe('cálculos monetarios', () => {
  it('convierte importes a centavos', () => expect(toCents('313.33')).toBe(31333))
  it('calcula meses de supervivencia', () => expect(survivalMonths(3000000, 0, 1500000)).toBe(2))
  it('no consume ahorros si el ingreso cubre los gastos', () => expect(survivalMonths(3000000, 1500000, 1200000)).toBe(Infinity))
})
