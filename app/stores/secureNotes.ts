import { defineStore } from 'pinia'

export interface SecureNote {
  id: string
  text: string
}

export const useSecureNotesStore = defineStore('secure-notes', {
  state: () => ({
    notes: [] as SecureNote[],
  }),
  actions: {
    addNote(text: string) {
      const trimmed = text.trim()
      if (!trimmed) return
      this.notes.push({ id: crypto.randomUUID(), text: trimmed })
    },
    updateNote(id: string, text: string) {
      const note = this.notes.find((item) => item.id === id)
      if (note) note.text = text
    },
    removeNote(id: string) {
      this.notes = this.notes.filter((note) => note.id !== id)
    },
    replaceNotes(notes: SecureNote[]) {
      this.notes = notes
    },
  },
})
