import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSecureNotesStore } from './secureNotes'

describe('secure notes store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('adds trimmed notes, updates, removes and replaces notes', () => {
    const store = useSecureNotesStore()

    store.addNote('   ')
    expect(store.notes).toEqual([])

    store.addNote('  Primeira nota  ')
    expect(store.notes).toHaveLength(1)
    expect(store.notes[0].text).toBe('Primeira nota')

    store.updateNote(store.notes[0].id, 'Nota editada')
    expect(store.notes[0].text).toBe('Nota editada')

    store.removeNote(store.notes[0].id)
    expect(store.notes).toEqual([])

    store.replaceNotes([
      { id: 'restored', text: 'Nota restaurada' },
    ])
    expect(store.notes).toEqual([
      { id: 'restored', text: 'Nota restaurada' },
    ])
  })

  it('ignores updates for unknown note ids', () => {
    const store = useSecureNotesStore()
    store.updateNote('unknown', 'changed')
    expect(store.notes).toEqual([])
  })
})
