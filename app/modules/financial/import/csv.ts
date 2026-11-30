import { divideMoney, moneyFromDecimal, moneyToCents, type Money } from '../domain/money'
import { parseIsoDate } from '../domain/cycles'
import { isUuidV7 } from '../domain/uuid'

export const CSV_HEADER = [
  'id', 'tipo', 'descricao', 'valor', 'data_operacao', 'ciclo_inicio',
  'frequencia', 'meio_pagamento', 'conta', 'conta_destino', 'cartao',
  'parcelas', 'parcelas_pagas', 'referencia',
] as const

export type CsvImportLineType =
  | 'receita_prevista' | 'despesa_prevista' | 'recebimento' | 'pagamento'
  | 'compra_cartao' | 'pagamento_fatura' | 'transferencia' | 'sincronizacao_saldo'

export interface CsvImportError {
  row: number
  line: number
  column: number
  columnName?: typeof CSV_HEADER[number]
  reason: string
  message: string
}

export interface CsvForecastRecord {
  kind: 'forecast'
  id?: string
  type: 'receita_prevista' | 'despesa_prevista'
  description: string
  amount: Money
  cycleStartDate: string
  frequency: 'por_ciclo' | 'uma_vez'
  paymentMethod?: 'dinheiro' | 'cartao'
  accountName?: string
  cardName?: string
  date?: string
  reference?: string
}

export interface CsvOperationRecord {
  kind: 'operation'
  id?: string
  type: 'recebimento' | 'pagamento' | 'pagamento_fatura' | 'transferencia' | 'sincronizacao_saldo'
  description: string
  amount: Money
  date: string
  cycleStartDate?: string
  paymentMethod?: 'dinheiro' | 'cartao'
  accountName?: string
  destinationAccountName?: string
  cardName?: string
  reference?: string
  invoiceCycleStartDate?: string
  liquidation?: 'parcial' | 'completa'
}

export interface CsvPurchaseRecord {
  kind: 'purchase'
  id?: string
  type: 'compra_cartao'
  description: string
  totalAmount: Money
  amount: Money
  date: string
  cycleStartDate: string
  cardName: string
  installments: Money[]
  paidInstallments: number
  installmentCount: number
  reference?: string
}

export type CsvImportRecord = CsvForecastRecord | CsvOperationRecord | CsvPurchaseRecord

export interface CsvImportContext {
  accountNames?: readonly string[]
  cardNames?: readonly string[]
  existingAccountNames?: readonly string[]
  existingCardNames?: readonly string[]
  existingIds?: readonly string[]
  accounts?: readonly (string | { name?: string })[]
  cards?: readonly (string | { name?: string })[]
  cycleResolver?: (date: string) => unknown
  resolveCycle?: (date: string) => unknown
  cycleExists?: (date: string) => boolean
  isValidCycle?: (date: string) => boolean
}

export interface CsvImportResult {
  ok: boolean
  accepted: boolean
  records: CsvImportRecord[]
  acceptedRecords: CsvImportRecord[]
  forecasts: CsvForecastRecord[]
  operations: CsvOperationRecord[]
  purchases: CsvPurchaseRecord[]
  errors: CsvImportError[]
}

interface ParsedRow {
  line: number
  fields: string[]
}

const TYPES = new Set<CsvImportLineType>([
  'receita_prevista', 'despesa_prevista', 'recebimento', 'pagamento',
  'compra_cartao', 'pagamento_fatura', 'transferencia', 'sincronizacao_saldo',
])

function csvParse(text: string): { header: string[] | null; rows: ParsedRow[]; syntaxErrors: CsvImportError[] } {
  let source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  source = source.replace(/\r\n?/g, '\n')
  const rows: ParsedRow[] = []
  const syntaxErrors: CsvImportError[] = []
  let fields: string[] = []
  let field = ''
  let inQuotes = false
  let line = 1
  let rowStart = 1
  let column = 1
  let i = 0

  const pushRow = () => {
    fields.push(field)
    rows.push({ line: rowStart, fields })
    fields = []
    field = ''
  }

  while (i < source.length) {
    const char = source[i]
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      field += char
      if (char === '\n') line++
      i++
      continue
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true
      i++
      continue
    }
    if (char === ',') {
      fields.push(field)
      field = ''
      column++
      i++
      continue
    }
    if (char === '\n') {
      pushRow()
      line++
      rowStart = line
      column = 1
      i++
      continue
    }
    if (char === '"') {
      syntaxErrors.push({
        row: rowStart, line: rowStart, column, reason: 'Aspas inválidas em campo não iniciado por aspas.',
        columnName: CSV_HEADER[column - 1], message: `Linha ${rowStart}, coluna ${column}: Aspas inválidas em campo não iniciado por aspas.`,
      })
    }
    field += char
    i++
  }
  if (inQuotes) {
    syntaxErrors.push({
      row: rowStart, line: rowStart, column, reason: 'Campo entre aspas não foi fechado.',
      columnName: CSV_HEADER[column - 1], message: `Linha ${rowStart}, coluna ${column}: Campo entre aspas não foi fechado.`,
    })
  }
  if (field.length > 0 || fields.length > 0 || !source.endsWith('\n')) pushRow()

  if (rows.length === 0) return { header: null, rows, syntaxErrors }
  const header = rows.shift()!.fields
  return { header, rows, syntaxErrors }
}

export function parseCsvText(text: string): { header: string[] | null; rows: ParsedRow[] } {
  const parsed = csvParse(text)
  return { header: parsed.header, rows: parsed.rows }
}

function namesFrom(values: readonly (string | { name?: string })[] | undefined): Set<string> {
  const names = new Set<string>()
  for (const value of values ?? []) {
    const name = typeof value === 'string' ? value : value.name
    if (name) names.add(name)
  }
  return names
}

function dateValid(value: string): boolean {
  try { parseIsoDate(value); return true } catch { return false }
}

function methodNormalized(value: string): 'dinheiro' | 'cartao' | undefined {
  if (value === 'C' || value === 'cartao') return 'cartao'
  if (value === 'D' || value === 'dinheiro') return 'dinheiro'
  return undefined
}

export function parseAndValidateCsv(text: string, context: CsvImportContext = {}): CsvImportResult {
  const parsed = csvParse(text)
  const errors: CsvImportError[] = [...parsed.syntaxErrors]
  const addError = (row: number, columnIndex: number, reason: string) => {
    const column = columnIndex + 1
    errors.push({
      row, line: row, column, columnName: CSV_HEADER[columnIndex],
      reason, message: `Linha ${row}, coluna ${column} (${CSV_HEADER[columnIndex]}): ${reason}`,
    })
  }

  if (!parsed.header) {
    addError(1, 0, 'O arquivo está vazio ou não contém cabeçalho.')
  } else {
    const evolutionHeader = parsed.header.length === 17
      && parsed.header.slice(0, 14).every((name, index) => name === CSV_HEADER[index])
      && parsed.header[14] === 'ciclo_fatura_inicio'
      && parsed.header[15] === 'limite_disponivel'
      && parsed.header[16] === 'liquidacao'
    const headerMatch = (parsed.header.length === CSV_HEADER.length
      && CSV_HEADER.every((name, index) => parsed.header![index] === name))
      || evolutionHeader
    if (!headerMatch) {
      for (let index = 0; index < CSV_HEADER.length; index++) {
        if (parsed.header[index] !== CSV_HEADER[index]) {
          addError(1, index, `Cabeçalho inválido; esperado "${CSV_HEADER[index]}".`)
        }
      }
      if (parsed.header.length > CSV_HEADER.length) {
        addError(1, CSV_HEADER.length, 'O cabeçalho contém colunas além do esquema esperado.')
      }
    }
  }

  const accounts = namesFrom([
    ...(context.accountNames ?? context.existingAccountNames ?? []),
    ...(context.accounts ?? []),
  ] as readonly (string | { name?: string })[])
  const cards = namesFrom([
    ...(context.cardNames ?? context.existingCardNames ?? []),
    ...(context.cards ?? []),
  ] as readonly (string | { name?: string })[])
  const existingIds = new Set((context.existingIds ?? []).map((id) => id.toLowerCase()))
  const fileIds = new Set<string>()
  const records: CsvImportRecord[] = []

  // Collect every supplied ID before validating references: references may point to later rows.
  for (const row of parsed.rows) {
    if (row.fields.length !== CSV_HEADER.length) continue
    const id = row.fields[0].trim()
    if (!id) continue
    if (!isUuidV7(id)) continue
    const normalized = id.toLowerCase()
    if (existingIds.has(normalized) || fileIds.has(normalized)) {
      addError(row.line, 0, 'O identificador está duplicado ou já existe no cofre.')
    } else {
      fileIds.add(normalized)
    }
  }

  for (const row of parsed.rows) {
    const rowNumber = row.line
    const evolutionRow = parsed.header?.length === 17
    const get = (index: number) => (row.fields[index] ?? '').trim()
    if (row.fields.length !== CSV_HEADER.length && !(evolutionRow && row.fields.length === 17)) {
      addError(rowNumber, Math.min(row.fields.length, CSV_HEADER.length - 1),
        `A linha deve conter exatamente ${CSV_HEADER.length} campos; encontrados ${row.fields.length}.`)
      continue
    }

    const [id, rawType, description, rawAmount, date, cycle, frequencyRaw, methodRaw,
      account, destination, card, parcelasRaw, paidRaw, referenceRaw] = row.fields.map((value) => value.trim())
    const evolutionFields = evolutionRow ? row.fields.map((value) => value.trim()) : null
    const invoiceCycle = evolutionFields?.[14] ?? ''

    const type = rawType as CsvImportLineType
    let valid = true
    const invalid = (columnIndex: number, reason: string) => { addError(rowNumber, columnIndex, reason); valid = false }
    if (!TYPES.has(type)) invalid(1, 'Tipo de linha inválido.')
    if (!description) invalid(2, 'A descrição é obrigatória.')

    let amount: Money | undefined
    if (!rawAmount) {
      invalid(3, 'O valor é obrigatório.')
    } else if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(rawAmount)) {
      invalid(3, 'Valor monetário inválido; use decimal positivo com ponto e no máximo duas casas.')
    } else {
      try {
        amount = moneyFromDecimal(rawAmount)
        if (moneyToCents(amount) <= 0n) invalid(3, 'O valor deve ser positivo.')
      } catch (error) {
        invalid(3, error instanceof Error ? error.message : 'Valor monetário inválido.')
      }
    }

    if (id) {
      if (!isUuidV7(id)) {
        invalid(0, 'O identificador deve ser um UUIDv7 válido.')
      }
    }

    if (referenceRaw) {
      if (!isUuidV7(referenceRaw)) {
        invalid(13, 'A referência deve ser um UUIDv7 válido.')
      } else {
        const normalized = referenceRaw.toLowerCase()
        if (!fileIds.has(normalized) && !existingIds.has(normalized)) {
          invalid(13, 'A referência não aponta para um ID válido presente no arquivo ou já persistido.')
        }
      }
    }

    const cycleResolver = context.cycleResolver ?? context.resolveCycle ?? context.cycleExists ?? context.isValidCycle
    const validateDate = (value: string, columnIndex: number, required: boolean, label: string) => {
      if (!value) {
        if (required) invalid(columnIndex, `${label} é obrigatório.`)
      } else if (!dateValid(value)) {
        invalid(columnIndex, 'Data inválida; use o formato ISO YYYY-MM-DD.')
      } else if (cycleResolver && columnIndex === 5) {
        try {
          const resolved = cycleResolver(value)
          if (resolved === false || resolved === null || resolved === undefined) invalid(columnIndex, 'O ciclo indicado não existe.')
        } catch {
          invalid(columnIndex, 'Não foi possível resolver o ciclo indicado.')
        }
      }
    }
    const validateCycle = (required: boolean) => validateDate(cycle, 5, required, 'O ciclo_inicio')

    if (type === 'receita_prevista') {
      validateCycle(true)
      validateDate(date, 4, false, 'A data_operacao')
      if (frequencyRaw !== 'por_ciclo' && frequencyRaw !== 'uma_vez') invalid(6, 'A frequência deve ser por_ciclo ou uma_vez.')
      if (!account) invalid(8, 'A conta é obrigatória.')
      else if (!accounts.has(account)) invalid(8, 'A conta referenciada não existe.')
    } else if (type === 'despesa_prevista') {
      validateCycle(true)
      validateDate(date, 4, false, 'A data_operacao')
      if (frequencyRaw !== 'por_ciclo' && frequencyRaw !== 'uma_vez') invalid(6, 'A frequência deve ser por_ciclo ou uma_vez.')
      const method = methodNormalized(methodRaw)
      if (!method) invalid(7, 'O meio_pagamento deve ser dinheiro, cartao, D ou C.')
      if (method === 'dinheiro') {
        if (!account) invalid(8, 'A conta é obrigatória para meio_pagamento=d_dinheiro.')
        else if (!accounts.has(account)) invalid(8, 'A conta referenciada não existe.')
      } else if (method === 'cartao') {
        if (!card) invalid(10, 'O cartão é obrigatório para meio_pagamento=cartao.')
        else if (!cards.has(card)) invalid(10, 'O cartão referenciado não existe.')
      }
    } else if (type === 'recebimento') {
      validateDate(date, 4, true, 'A data_operacao')
      validateCycle(false)
      if (!account) invalid(8, 'A conta é obrigatória.')
      else if (!accounts.has(account)) invalid(8, 'A conta referenciada não existe.')
    } else if (type === 'pagamento') {
      validateDate(date, 4, true, 'A data_operacao')
      validateCycle(false)
      const method = methodNormalized(methodRaw)
      if (!method) invalid(7, 'O meio_pagamento deve ser dinheiro, cartao, D ou C.')
      if (method === 'dinheiro') {
        if (!account) invalid(8, 'A conta é obrigatória para pagamento em dinheiro.')
        else if (!accounts.has(account)) invalid(8, 'A conta referenciada não existe.')
      } else if (method === 'cartao') {
        if (!card) invalid(10, 'O cartão é obrigatório para pagamento no cartão.')
        else if (!cards.has(card)) invalid(10, 'O cartão referenciado não existe.')
      }
    } else if (type === 'compra_cartao') {
      validateDate(date, 4, true, 'A data_operacao')
      validateCycle(true)
      if (!card) invalid(10, 'O cartão é obrigatório.')
      else if (!cards.has(card)) invalid(10, 'O cartão referenciado não existe.')
      if (parcelasRaw && !/^[1-9]\d*$/.test(parcelasRaw)) invalid(11, 'Parcelas deve ser um inteiro maior ou igual a 1.')
      if (paidRaw && !/^\d+$/.test(paidRaw)) invalid(12, 'Parcelas_pagas deve ser um inteiro entre zero e parcelas.')
    } else if (type === 'pagamento_fatura') {
      validateDate(date, 4, true, 'A data_operacao')
      validateCycle(false)
      if (evolutionRow && !invoiceCycle) invalid(14, 'ciclo_fatura_inicio é obrigatório no pagamento de fatura.')
      else if (invoiceCycle && !dateValid(invoiceCycle)) invalid(14, 'Ciclo da fatura inválido; use o formato ISO YYYY-MM-DD.')
      if (!account) invalid(8, 'A conta é obrigatória.')
      else if (!accounts.has(account)) invalid(8, 'A conta referenciada não existe.')
      if (!card) invalid(10, 'O cartão é obrigatório.')
      else if (!cards.has(card)) invalid(10, 'O cartão referenciado não existe.')
    } else if (type === 'transferencia') {
      validateDate(date, 4, true, 'A data_operacao')
      validateCycle(false)
      if (!account) invalid(8, 'A conta de origem é obrigatória.')
      else if (!accounts.has(account)) invalid(8, 'A conta referenciada não existe.')
      if (!destination) invalid(9, 'A conta_destino é obrigatória.')
      else if (!accounts.has(destination)) invalid(9, 'A conta de destino referenciada não existe.')
      if (account && destination && account === destination) invalid(9, 'As contas de origem e destino devem ser diferentes.')
    } else if (type === 'sincronizacao_saldo') {
      validateDate(date, 4, true, 'A data_operacao')
      validateCycle(false)
      if ((account ? 1 : 0) + (card ? 1 : 0) !== 1) {
        invalid(8, 'Sincronização de saldo exige exatamente um destino: conta ou cartão.')
      } else if (account && !accounts.has(account)) invalid(8, 'A conta referenciada não existe.')
      else if (card && !cards.has(card)) invalid(10, 'O cartão referenciado não existe.')
    }

    let installmentCount = 1
    let paidInstallments = 0
    if (type === 'compra_cartao') {
      installmentCount = parcelasRaw ? Number(parcelasRaw) : 1
      paidInstallments = paidRaw ? Number(paidRaw) : 0
      if (Number.isSafeInteger(installmentCount) && installmentCount >= 1
        && Number.isSafeInteger(paidInstallments) && paidInstallments >= 0
        && paidInstallments > installmentCount) {
        invalid(12, 'Parcelas_pagas não pode ser maior que parcelas.')
      }
      if (!Number.isSafeInteger(installmentCount) || installmentCount < 1) installmentCount = 1
      if (!Number.isSafeInteger(paidInstallments) || paidInstallments < 0) paidInstallments = 0
    }

    if (valid && amount) {
      const normalizedId = id ? id.toLowerCase() : undefined
      if (type === 'receita_prevista' || type === 'despesa_prevista') {
        const method = methodNormalized(methodRaw)
        records.push({
          kind: 'forecast', id: normalizedId, type,
          description, amount, cycleStartDate: cycle,
          frequency: frequencyRaw === 'uma_vez' ? 'uma_vez' : 'por_ciclo',
          paymentMethod: method, accountName: account || undefined, cardName: card || undefined,
          date: date || undefined, reference: referenceRaw.toLowerCase() || undefined,
        })
      } else if (type === 'compra_cartao') {
        records.push({
          kind: 'purchase', id: normalizedId, type, description, totalAmount: amount, amount,
          date, cycleStartDate: cycle, cardName: card,
          installments: divideMoney(amount, installmentCount),
          paidInstallments, installmentCount,
          reference: referenceRaw.toLowerCase() || undefined,
        })
      } else {
        const method = methodNormalized(methodRaw)
        records.push({
          kind: 'operation', id: normalizedId, type,
          description, amount, date, cycleStartDate: cycle || undefined,
          paymentMethod: method, accountName: account || undefined,
          destinationAccountName: destination || undefined, cardName: card || undefined,
          reference: referenceRaw.toLowerCase() || undefined,
          invoiceCycleStartDate: evolutionFields?.[14] || undefined,
          liquidation: evolutionFields?.[16] === 'parcial' ? 'parcial'
            : evolutionFields?.[16] === 'completa' ? 'completa'
            : undefined,
        })
      }
    }
  }

  // References in later rows are valid once all IDs have been collected.
  if (errors.length === 0) {
    const valid = records
    return {
      ok: true, accepted: true, records: valid, acceptedRecords: valid,
      forecasts: valid.filter((record): record is CsvForecastRecord => record.kind === 'forecast'),
      operations: valid.filter((record): record is CsvOperationRecord => record.kind === 'operation'),
      purchases: valid.filter((record): record is CsvPurchaseRecord => record.kind === 'purchase'),
      errors: [],
    }
  }
  return {
    ok: false, accepted: false, records: [], acceptedRecords: [],
    forecasts: [], operations: [], purchases: [], errors,
  }
}

export const validateCsvImport = parseAndValidateCsv
export const parseCsvImport = parseAndValidateCsv
