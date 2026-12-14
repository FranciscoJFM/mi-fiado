export const pesos = (cents: number, decimals = 0) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(cents / 100)

export const toCents = (value: string) => Math.round((Number(value) || 0) * 100)

export function survivalMonths(savings: number, income: number, expenses: number) {
  const monthlyUse = Math.max(0, expenses - income)
  return monthlyUse === 0 ? Infinity : savings / monthlyUse
}
