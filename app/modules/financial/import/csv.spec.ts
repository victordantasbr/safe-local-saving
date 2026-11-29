import { describe, expect, it } from 'vitest'
import { moneyToCents } from '../domain/money'
import { CSV_HEADER, parseAndValidateCsv } from './csv'

const header = CSV_HEADER.join(',')
const forecastId = '0194b8ca-0000-7000-8000-000000000001'
const paymentId = '0194b8ca-0000-7000-8000-000000000002'
const purchaseId = '0194b8ca-0000-7000-8000-000000000003'

function context() {
  return {
    accountNames: ['Conta principal'],
    cardNames: ['Cartão pessoal'],
    cycleResolver: (date: string) => date === '2027-01-05',
  }
}

describe('CSV financial import', () => {
  it('accepts BOM and standard quoted fields with commas', () => {
    const csv = `\uFEFF${header}\n${forecastId},receita_prevista,"Salário, mensal",11000.00,,2027-01-05,por_ciclo,,Conta principal,,,,,`
    const result = parseAndValidateCsv(csv, context())
    expect(result.accepted).toBe(true)
    expect(result.forecasts).toHaveLength(1)
    expect(result.forecasts[0].description).toBe('Salário, mensal')
  })

  it('returns all located row and column errors atomically', () => {
    const csv = `${header}\nbad,desconhecido,,1.001,2027-99-99,no-cycle,às_vezes,X,,,,1,-1,`
    const result = parseAndValidateCsv(csv, {
      accountNames: [], cardNames: [], cycleResolver: () => false,
    })
    expect(result.accepted).toBe(false)
    expect(result.records).toEqual([])
    expect(result.errors.length).toBeGreaterThanOrEqual(4)
    expect(result.errors.every((error) => error.row === 2 && error.column >= 1)).toBe(true)
  })

  it('rejects duplicate and invalid IDs and invalid references', () => {
    const invalidId = '0194b8ca-0000-6000-8000-000000000001'
    const csv = `${header}
${forecastId},receita_prevista,Uma,10.00,,2027-01-05,uma_vez,,Conta principal,,,,,${paymentId}
${forecastId},recebimento,Duas,20.00,2027-01-10,,por_ciclo,,Conta principal,,,,,
${invalidId},pagamento,Três,30.00,2027-01-10,,por_ciclo,D,,,,,,`
    const result = parseAndValidateCsv(csv, context())
    expect(result.accepted).toBe(false)
    expect(result.errors.some((error) => error.reason.includes('duplicado'))).toBe(true)
    expect(result.errors.some((error) => error.reason.includes('UUIDv7'))).toBe(true)
  })

  it('validates decimal Money, account/card names and cycles', () => {
    const csv = `${header}
${forecastId},despesa_prevista,Aluguel,12.345,,2026-02-30,por_ciclo,D,Conta ausente,,,,,
${paymentId},pagamento,Cartão,10.00,2027-01-10,,por_ciclo,C,,,"Cartão ausente",,,`
    const result = parseAndValidateCsv(csv, context())
    expect(result.accepted).toBe(false)
    expect(result.errors.some((error) => error.columnName === 'valor')).toBe(true)
    expect(result.errors.some((error) => error.reason.includes('conta'))).toBe(true)
    expect(result.errors.some((error) => error.reason.includes('cartão') || error.reason.includes('Cartão'))).toBe(true)
  })

  it('normalizes C/D methods and distributes remaining cents exactly', () => {
    const paymentRow = [
      paymentId, 'pagamento', 'Pagamento cartão', '10.00', '2027-01-10', '',
      '', 'C', '', '', 'Cartão pessoal', '', '', '',
    ].join(',')
    const purchaseRow = [
      purchaseId, 'compra_cartao', 'Compra parcelada', '10.00', '2027-01-10', '2027-01-05',
      '', '', '', '', 'Cartão pessoal', '3', '1', '',
    ].join(',')
    const result = parseAndValidateCsv(`${header}\n${paymentRow}\n${purchaseRow}`, context())
    expect(result.accepted).toBe(true)
    expect(result.operations[0].paymentMethod).toBe('cartao')
    expect(result.purchases[0].paidInstallments).toBe(1)
    expect(result.purchases[0].installments.map(moneyToCents)).toEqual([334n, 333n, 333n])
  })

  it('allows references to IDs in a later row', () => {
    const paymentRow = [
      paymentId, 'pagamento', 'Quitação', '10.00', '2027-01-10', '',
      '', 'D', 'Conta principal', '', '', '', '', forecastId,
    ].join(',')
    const forecastRow = [
      forecastId, 'receita_prevista', 'Prevista', '10.00', '', '2027-01-05',
      'uma_vez', '', 'Conta principal', '', '', '', '', '',
    ].join(',')
    const result = parseAndValidateCsv(`${header}\n${paymentRow}\n${forecastRow}`, context())
    expect(result.accepted).toBe(true)
  })
})
