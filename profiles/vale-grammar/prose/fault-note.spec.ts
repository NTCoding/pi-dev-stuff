import { describe, expect, it } from 'vitest'
import { buildFaultNote } from './fault-note'
import { unrepairedAlerts } from './repair-prose'

describe('the note the agent receives', () => {
  it('names the document, the count and the fault', () => {
    const note = buildFaultNote('/pad/pages/notes.md', [
      { check: 'Editorial.EditorialLongSentence', line: 5, message: 'Split it.' },
    ])

    expect(note).toContain('found 1 fault in notes.md that cannot be repaired by any script')
    expect(note).toContain('- line 5, EditorialLongSentence: Split it.')
  })

  it('counts more than one fault', () => {
    const note = buildFaultNote('/pad/pages/notes.md', [
      { check: 'Editorial.EditorialLongSentence', line: 5, message: 'Split it.' },
      { check: 'Editorial.EditorialAiVerb', line: 9, message: 'Use the plain verb.' },
    ])

    expect(note).toContain('found 2 faults')
    expect(note.split('\n').filter((line) => line.startsWith('- line '))).toHaveLength(2)
  })

  it('tells the agent to change nothing else', () => {
    const note = buildFaultNote('/pad/pages/notes.md', [
      { check: 'Editorial.EditorialLongSentence', line: 5, message: 'Split it.' },
    ])

    expect(note).toContain('Do not change any other sentence, heading, list or code block')
  })

  it('says when the document was put back', () => {
    const note = buildFaultNote(
      '/pad/pages/notes.md',
      [{ check: 'Editorial.EditorialLongSentence', line: 5, message: 'Split it.' }],
      true,
    )

    expect(note).toContain('the document was put back to the version before it')
  })
})

describe('the faults a script cannot repair', () => {
  it('keeps a rule that needs a writer', () => {
    const text = 'The system shall store it.'
    const leftover = unrepairedAlerts(text, text, [
      { check: 'Editorial.EditorialShall', line: 1, message: 'Say what it does.' },
    ])

    expect(leftover).toHaveLength(1)
  })

  it('drops a fault whose line the repair changed', () => {
    const before = 'The colour of the page.'
    const after = 'The color of the page.'
    const leftover = unrepairedAlerts(before, after, [
      { check: 'Editorial.EditorialSpelling', line: 1, message: 'Write the American word.' },
    ])

    expect(leftover).toHaveLength(0)
  })
})
