import { describe, expect, it } from 'vitest'
import { buildRepairNote } from './repair-note'

const connection = { line: 3, phrase: ', and', replacement: ', while' }

describe('the note the agent receives after a repair', () => {
  it.each([
    ['that the check rewrote the sentence', 'The Vale check rewrote 1 sentence in notes.md'],
    ['the line and the connection it wrote', '- line 3: ", and" became ", while"'],
    [
      'that the connection is kept only where it fits',
      'keep the new connection only where it says how the 2 halves relate',
    ],
    ['the connection to write when the new one does not fit', 'such as but, so or because'],
    [
      'that nothing else may change',
      'Do not change any other sentence, heading, list or code block',
    ],
  ])('says %s', (_topic, expected) => {
    expect(buildRepairNote('/pad/pages/notes.md', [connection])).toContain(expected)
  })

  it('counts more than one rewritten sentence', () => {
    const note = buildRepairNote('/pad/pages/notes.md', [
      connection,
      { line: 8, phrase: ', and', replacement: ', while' },
    ])

    expect(note).toContain('rewrote 2 sentences')
    expect(note.split('\n').filter((line) => line.startsWith('- line '))).toHaveLength(2)
  })
})
