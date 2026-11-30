export type CyclePeriodicity = 'weekly' | 'biweekly' | 'monthly' | 'bimonthly' | 'quarterly' | 'semiannual' | 'annual'

export interface Cycle {
  id: string
  startDate: string
  endDate: string
  index: number
  estimated: boolean
}

export function monthlyCycleLabel(cycleStart: string): string {
  const date = parseIsoDate(cycleStart)
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`
}

const MONTHS_PER_CYCLE: Partial<Record<CyclePeriodicity, number>> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
}

export function parseIsoDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('A data deve estar no formato YYYY-MM-DD.')
  const date = new Date(`${value}T00:00:00.000Z`)
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error('Data inválida.')
  }
  return date
}

export function cycleStartDate(anchorDate: string, periodicity: CyclePeriodicity, index: number): string {
  if (!Number.isSafeInteger(index)) throw new Error('Índice de ciclo inválido.')
  const anchor = parseIsoDate(anchorDate)
  const monthCount = MONTHS_PER_CYCLE[periodicity]
  if (monthCount !== undefined) {
    const absoluteMonth = anchor.getUTCFullYear() * 12 + anchor.getUTCMonth() + monthCount * index
    const year = Math.floor(absoluteMonth / 12)
    const month = absoluteMonth - year * 12
    const day = Math.min(anchor.getUTCDate(), daysInMonth(year, month))
    return dateString(new Date(Date.UTC(year, month, day)))
  }

  const days = periodicity === 'weekly' ? 7 : periodicity === 'biweekly' ? 14 : 0
  if (!days) throw new Error('Periodicidade inválida.')
  anchor.setUTCDate(anchor.getUTCDate() + days * index)
  return dateString(anchor)
}

export function getCycle(
  anchorDate: string,
  periodicity: CyclePeriodicity,
  index: number,
  asOfDate = new Date().toISOString().slice(0, 10),
): Cycle {
  const startDate = cycleStartDate(anchorDate, periodicity, index)
  const nextStartDate = cycleStartDate(anchorDate, periodicity, index + 1)
  const end = parseIsoDate(nextStartDate)
  end.setUTCDate(end.getUTCDate() - 1)
  parseIsoDate(asOfDate)
  return {
    id: `${startDate}:${periodicity}`,
    startDate,
    endDate: dateString(end),
    index,
    estimated: startDate > asOfDate,
  }
}

export function cycleForDate(anchorDate: string, periodicity: CyclePeriodicity, date: string): Cycle {
  const anchor = parseIsoDate(anchorDate)
  const target = parseIsoDate(date)
  let index: number
  const monthsPerCycle = MONTHS_PER_CYCLE[periodicity]
  if (monthsPerCycle !== undefined) {
    const monthDifference = (target.getUTCFullYear() - anchor.getUTCFullYear()) * 12
      + target.getUTCMonth() - anchor.getUTCMonth()
    index = Math.floor(monthDifference / monthsPerCycle)
  } else {
    const daysPerCycle = periodicity === 'weekly' ? 7 : periodicity === 'biweekly' ? 14 : 0
    if (!daysPerCycle) throw new Error('Periodicidade inválida.')
    const dayDifference = Math.floor((target.getTime() - anchor.getTime()) / 86_400_000)
    index = Math.floor(dayDifference / daysPerCycle)
  }
  if (cycleStartDate(anchorDate, periodicity, index) > date) index -= 1
  return getCycle(anchorDate, periodicity, index, date)
}

export function cyclesAround(anchorDate: string, periodicity: CyclePeriodicity, startIndex: number, count: number): Cycle[] {
  if (!Number.isSafeInteger(startIndex) || !Number.isSafeInteger(count) || count < 0) {
    throw new Error('Intervalo de ciclos inválido.')
  }
  return Array.from({ length: count }, (_, offset) => getCycle(anchorDate, periodicity, startIndex + offset))
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
}

function dateString(date: Date): string {
  return date.toISOString().slice(0, 10)
}
