declare const moneyBrand: unique symbol

export type Money = string & { readonly [moneyBrand]: 'BRL cents' }

const MAX_CENTS = BigInt(Number.MAX_SAFE_INTEGER)
const DECIMAL_PATTERN = /^(-?)(0|[1-9]\d*)(?:\.(\d{1,2}))?$/
const PT_BR_DECIMAL_PATTERN = /^(-?)(0|[1-9]\d*)(?:,(\d{1,2}))?$/
const PT_BR_GROUPED_PATTERN = /^(-?)((?:0|[1-9]\d{0,2})(?:\.\d{3})+)(?:,(\d{1,2}))?$/
const CENTS_PATTERN = /^-?(0|[1-9]\d*)$/

export function formatMoneyInput(value: string): string {
  const negative = value.trimStart().startsWith('-')
  const digits = value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  const padded = digits.padStart(3, '0')
  const whole = padded.slice(0, -2)
  const fraction = padded.slice(-2)

  return `${negative ? '-' : ''}${whole},${fraction}`
}

export function moneyFromDecimal(value: string): Money {
  if (typeof value !== 'string') throw new Error('O valor monetário deve ser informado como texto decimal.')
  const match = DECIMAL_PATTERN.exec(value)
    ?? PT_BR_GROUPED_PATTERN.exec(value)
    ?? PT_BR_DECIMAL_PATTERN.exec(value)
  if (!match) throw new Error('Valor monetário inválido; use ponto ou vírgula decimal e no máximo duas casas.')

  const [, sign, whole, fraction = ''] = match
  const cents = BigInt(whole.replaceAll('.', '')) * 100n + BigInt(fraction.padEnd(2, '0'))
  return fromCents(sign === '-' ? -cents : cents)
}

export function moneyFromCents(value: string): Money {
  if (typeof value !== 'string' || !CENTS_PATTERN.test(value)) throw new Error('Centavos inválidos.')
  return fromCents(BigInt(value))
}

export function moneyToCents(value: Money): bigint {
  if (typeof value !== 'string' || !CENTS_PATTERN.test(value)) throw new Error('Money inválido.')
  const cents = BigInt(value)
  assertRange(cents)
  return cents
}

export function addMoney(left: Money, right: Money): Money {
  return fromCents(moneyToCents(left) + moneyToCents(right))
}

export function subtractMoney(left: Money, right: Money): Money {
  return fromCents(moneyToCents(left) - moneyToCents(right))
}

export function multiplyMoney(value: Money, multiplier: number): Money {
  if (!Number.isSafeInteger(multiplier) || multiplier < 0) {
    throw new Error('O multiplicador deve ser um inteiro não negativo.')
  }
  return fromCents(moneyToCents(value) * BigInt(multiplier))
}

export function compareMoney(left: Money, right: Money): -1 | 0 | 1 {
  const a = moneyToCents(left)
  const b = moneyToCents(right)
  return a < b ? -1 : a > b ? 1 : 0
}

export function divideMoney(value: Money, divisor: number): Money[] {
  if (!Number.isSafeInteger(divisor) || divisor < 1) {
    throw new Error('A quantidade de parcelas deve ser um inteiro positivo.')
  }
  const cents = moneyToCents(value)
  const count = BigInt(divisor)
  const quotient = cents / count
  const remainder = cents % count
  const remainderCount = remainder < 0n ? -remainder : remainder
  const direction = cents < 0n ? -1n : 1n

  return Array.from({ length: divisor }, (_, index) =>
    fromCents(quotient + (BigInt(index) < remainderCount ? direction : 0n)),
  )
}

export function formatMoney(value: Money, locale = 'pt-BR'): string {
  const cents = moneyToCents(value)
  const sign = cents < 0n ? '-' : ''
  const absolute = cents < 0n ? -cents : cents
  const whole = (absolute / 100n).toString()
  const fraction = (absolute % 100n).toString().padStart(2, '0')
  const integer = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(BigInt(whole))

  return `${sign}R$ ${integer},${fraction}`
}

function fromCents(cents: bigint): Money {
  assertRange(cents)
  return cents.toString() as Money
}

function assertRange(cents: bigint): void {
  if (cents > MAX_CENTS || cents < -MAX_CENTS) {
    throw new Error('Valor monetário excede o limite seguro de centavos.')
  }
}
