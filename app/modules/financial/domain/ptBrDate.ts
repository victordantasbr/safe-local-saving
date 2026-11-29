import { parseIsoDate } from './cycles'

export function parsePtBrDate(value: string): string {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim())
  if (!match) throw new Error('Informe a data no formato DD/MM/AAAA.')

  const [, day, month, year] = match
  const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  parseIsoDate(isoDate)
  return isoDate
}

export function formatPtBrDate(value: string): string {
  if (!value) return ''
  const date = parseIsoDate(value)
  const day = String(date.getUTCDate()).padStart(2, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${date.getUTCFullYear()}`
}
