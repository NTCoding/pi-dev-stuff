import { describe, expect, it } from 'vitest'
import { buildFaultNote } from './fault-note'
import { unrepairedAlerts } from './repair-prose'

describe('the note the agent receives', () => {
  it('names the document, the count and the fault', () => {
    const note = buildFaultNote('/pad/pages/notes.md', [
      { check: 'Grammar.GrammarLongSentence', line: 5, message: 'Split it.' },
    ])

    expect(note).toContain('found 1 fault in notes.md that cannot be repaired by any script')
    expect(note).toContain('- line 5, GrammarLongSentence: Split it.')
  })

  it('quotes the words Vale matched, so the agent can find the fault', () => {
    const note = buildFaultNote('/pad/pages/notes.md', [
      {
        check: 'Grammar.GrammarMotionVerb',
        line: 3,
        match: 'sits',
        message: "Don't use the verb 'sits'. Use a more precise verb instead.",
      },
    ])

    expect(note).toContain(
      "- line 3, \"sits\", GrammarMotionVerb: Don't use the verb 'sits'. Use a more precise verb instead.",
    )
  })

  it('counts more than one fault', () => {
    const note = buildFaultNote('/pad/pages/notes.md', [
      { check: 'Grammar.GrammarLongSentence', line: 5, message: 'Split it.' },
      { check: 'Grammar.GrammarAiVerb', line: 9, message: 'Use the plain verb.' },
    ])

    expect(note).toContain('found 2 faults')
    expect(note.split('\n').filter((line) => line.startsWith('- line '))).toHaveLength(2)
  })

  it('tells the agent to change nothing else', () => {
    const note = buildFaultNote('/pad/pages/notes.md', [
      { check: 'Grammar.GrammarLongSentence', line: 5, message: 'Split it.' },
    ])

    expect(note).toContain('Do not change any other sentence, heading, list or code block')
  })

  it('asks the agent to avoid the same mistakes for the rest of the session', () => {
    const note = buildFaultNote('/pad/pages/notes.md', [
      { check: 'Grammar.GrammarLongSentence', line: 5, message: 'Split it.' },
    ])

    expect(note).toContain('avoid the same mistakes for the rest of the session')
  })

  it('says when the document was put back', () => {
    const note = buildFaultNote(
      '/pad/pages/notes.md',
      [{ check: 'Grammar.GrammarLongSentence', line: 5, message: 'Split it.' }],
      true,
    )

    expect(note).toContain('the document was put back to the version before it')
  })
})

describe('the faults a script cannot repair', () => {
  it('keeps a fault whose line the repair left alone', () => {
    const text = 'The README holds the list.'
    const leftover = unrepairedAlerts(text, text, [
      { check: 'Grammar.GrammarBannedWord', line: 1, message: 'Choose a word that fits.' },
    ])

    expect(leftover).toHaveLength(1)
  })

  it('drops a fault whose line the repair changed', () => {
    const before = 'The colour of the page.'
    const after = 'The color of the page.'
    const leftover = unrepairedAlerts(before, after, [
      { check: 'Grammar.GrammarSpelling', line: 1, message: 'Write the American word.' },
    ])

    expect(leftover).toHaveLength(0)
  })
})
