import type { Commitment, Transaction } from '../types'

export const BACKUP_VERSION = 2
const legacyIds = new Set(['i1', 'e1', 'p1', 'p2', 'p3'])

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const isDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

const isTransaction = (value: unknown): value is Transaction => {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && typeof value.name === 'string'
    && value.name.trim().length > 0
    && (value.kind === 'income' || value.kind === 'expense')
    && Number.isSafeInteger(value.amount)
    && Number(value.amount) > 0
    && isDate(value.date)
}

const isCommitment = (value: unknown): value is Commitment => {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && typeof value.name === 'string'
    && value.name.trim().length > 0
    && Number.isSafeInteger(value.amount)
    && Number(value.amount) > 0
    && isDate(value.date)
    && (value.icon === 'car' || value.icon === 'energy' || value.icon === 'cart' || value.icon === 'other')
    && (value.recurrence === undefined || value.recurrence === 'monthly' || value.recurrence === 'biweekly')
}

export function createBackup(transactions: Transaction[], commitments: Commitment[], profile: { name: string }) {
  return {
    format: 'mi-quincena-backup',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    transactions,
    commitments,
    profile,
  }
}

export function parseBackup(contents: string) {
  const parsed: unknown = JSON.parse(contents)
  if (!isRecord(parsed) || parsed.format !== 'mi-quincena-backup' || (parsed.version !== 1 && parsed.version !== BACKUP_VERSION)) {
    throw new Error('El archivo no es un respaldo compatible de Mi Quincena.')
  }
  if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.commitments)) {
    throw new Error('El respaldo está incompleto o dañado.')
  }
  if (!parsed.transactions.every(isTransaction) || !parsed.commitments.every(isCommitment)) {
    throw new Error('Hay movimientos o compromisos inválidos en el respaldo.')
  }
  const profile = parsed.version === 1 ? { name: '' } : parsed.profile
  if (!isRecord(profile) || typeof profile.name !== 'string' || profile.name.length > 40) {
    throw new Error('El perfil guardado en el respaldo no es válido.')
  }

  return {
    transactions: parsed.transactions.filter(item => !legacyIds.has(item.id)),
    commitments: parsed.commitments.filter(item => !legacyIds.has(item.id)),
    profile: { name: profile.name },
  }
}
