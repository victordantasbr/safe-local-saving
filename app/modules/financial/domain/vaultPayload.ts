import { createInitialFinancialState, validateFinancialState, type FinancialState } from './model'

export interface VaultNote {
  id: string
  text: string
}

export interface EncryptedAppPayload {
  schema: 'encrypted-app-state'
  version: 1
  notes: VaultNote[]
  financial: FinancialState
}

export function createEncryptedAppPayload(financial: FinancialState, notes: readonly VaultNote[] = []): EncryptedAppPayload {
  return {
    schema: 'encrypted-app-state',
    version: 1,
    notes: notes.map((note) => ({ ...note })),
    financial: validateFinancialState(financial),
  }
}

export function restoreEncryptedAppPayload(value: unknown): EncryptedAppPayload {
  if (!isRecord(value)) throw new Error('Conteúdo cifrado da aplicação inválido.')

  if (value.schema === 'encrypted-app-state') {
    if (value.version !== 1 || !Array.isArray(value.notes)) {
      throw new Error('Versão ou estrutura do conteúdo cifrado incompatível.')
    }
    return createEncryptedAppPayload(validateFinancialState(value.financial), validateNotes(value.notes))
  }

  if ('settings' in value) {
    return createEncryptedAppPayload(validateFinancialState(value))
  }

  if (Array.isArray(value.notes)) {
    return createEncryptedAppPayload(createInitialFinancialState(), validateNotes(value.notes))
  }

  throw new Error('Conteúdo cifrado sem estado financeiro ou notas compatíveis.')
}

function validateNotes(values: unknown[]): VaultNote[] {
  return values.map((value) => {
    if (!isRecord(value) || typeof value.id !== 'string' || typeof value.text !== 'string') {
      throw new Error('Nota restaurada inválida.')
    }
    return { id: value.id, text: value.text }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
