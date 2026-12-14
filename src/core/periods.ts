import type { Commitment, Transaction } from '../types'

export type Half = 1 | 2
export type PeriodRange = { month: string; half: Half; start: string; end: string; label: string }
export type PeriodSummary = { income: number; paid: number; pending: number; available: number; movementCount: number }

export const localDateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
export const localDate = (value: string) => new Date(`${value}T12:00:00`)

export function getPeriod(month: string, half: Half): PeriodRange {
  const [year, monthIndex] = month.split('-').map(Number)
  const first = half === 1 ? new Date(year, monthIndex - 1, 1) : new Date(year, monthIndex - 1, 16)
  const last = half === 1 ? new Date(year, monthIndex - 1, 15) : new Date(year, monthIndex, 0)
  const monthLabel = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' }).format(first)
  return {
    month,
    half,
    start: localDateValue(first),
    end: localDateValue(last),
    label: `${monthLabel} · Quincena ${half}`,
  }
}

export function shiftMonth(month: string, amount: number) {
  const [year, monthIndex] = month.split('-').map(Number)
  return localDateValue(new Date(year, monthIndex - 1 + amount, 1)).slice(0, 7)
}

export function previousPeriod(month: string, half: Half): PeriodRange {
  return half === 2 ? getPeriod(month, 1) : getPeriod(shiftMonth(month, -1), 2)
}

export function recentPeriods(today: Date, count = 12): PeriodRange[] {
  let year = today.getFullYear()
  let monthIndex = today.getMonth()
  let half: Half = today.getDate() <= 15 ? 1 : 2
  const periods: PeriodRange[] = []
  for (let index = 0; index < count; index += 1) {
    periods.push(getPeriod(`${year}-${String(monthIndex + 1).padStart(2, '0')}`, half))
    if (half === 2) half = 1
    else {
      half = 2
      monthIndex -= 1
      if (monthIndex < 0) { monthIndex = 11; year -= 1 }
    }
  }
  return periods
}

export function summarizePeriod(transactions: Transaction[], commitments: Commitment[], range: PeriodRange, includeOverdue = false): PeriodSummary {
  const periodTransactions = transactions.filter(item => item.date >= range.start && item.date <= range.end)
  const periodCommitments = commitments.filter(item => includeOverdue ? item.date <= range.end : item.date >= range.start && item.date <= range.end)
  const income = periodTransactions.filter(item => item.kind === 'income').reduce((total, item) => total + item.amount, 0)
  const paid = periodTransactions.filter(item => item.kind === 'expense').reduce((total, item) => total + item.amount, 0)
  const pending = periodCommitments.reduce((total, item) => total + item.amount, 0)
  return { income, paid, pending, available: income - paid - pending, movementCount: periodTransactions.length }
}

const normalizeName = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export type RecurringCandidate = { name: string; amount: number; latestDate: string; occurrences: number; nextDate: string }

function addMonthAtAnchor(value: string, anchorDay: number) {
  const date = localDate(value)
  const nextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1)
  const lastDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate()
  return localDateValue(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), Math.min(anchorDay, lastDay)))
}

export function nextRecurrenceDate(date: string, frequency: 'monthly' | 'biweekly', after: string) {
  let next = date
  const anchorDay = localDate(date).getDate()
  do {
    next = frequency === 'monthly' ? addMonthAtAnchor(next, anchorDay) : localDateValue(new Date(localDate(next).getFullYear(), localDate(next).getMonth(), localDate(next).getDate() + 15))
  } while (next <= after)
  return next
}

export function recurringExpenseCandidates(transactions: Transaction[], commitments: Commitment[], today: string): RecurringCandidate[] {
  const groups = new Map<string, Transaction[]>()
  for (const item of transactions) {
    if (item.kind !== 'expense') continue
    const key = normalizeName(item.name)
    if (!key) continue
    groups.set(key, [...(groups.get(key) ?? []), item])
  }

  const activeNames = new Set(commitments.filter(item => item.recurrence).map(item => normalizeName(item.name)))
  const currentDate = localDate(today)
  return [...groups.entries()].flatMap(([key, items]) => {
    const months = new Set(items.map(item => item.date.slice(0, 7)))
    const ordered = [...items].sort((a, b) => a.date.localeCompare(b.date))
    const latest = ordered.at(-1)
    if (!latest || months.size < 2 || activeNames.has(key)) return []
    const daysSince = Math.round((currentDate.getTime() - localDate(latest.date).getTime()) / 86400000)
    if (daysSince < 0 || daysSince > 75) return []
    const amounts = ordered.map(item => item.amount)
    const minAmount = Math.min(...amounts)
    const maxAmount = Math.max(...amounts)
    if (maxAmount - minAmount > maxAmount * 0.15) return []
    const anchorDay = localDate(latest.date).getDate()
    let nextDate = addMonthAtAnchor(latest.date, anchorDay)
    while (nextDate <= today) nextDate = addMonthAtAnchor(nextDate, anchorDay)
    return [{ name: latest.name, amount: latest.amount, latestDate: latest.date, occurrences: months.size, nextDate }]
  }).sort((a, b) => a.nextDate.localeCompare(b.nextDate)).slice(0, 5)
}
