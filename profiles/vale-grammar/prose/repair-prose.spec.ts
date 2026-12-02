import { describe, expect, it } from 'vitest'
import { repairProse } from './repair-prose'

describe('repairing prose', () => {
  it('deletes an emoji from the line that reported it', () => {
    expect(
      repairProse('## ❓ What does an index do?', [{ check: 'Grammar.GrammarEmoji', line: 1 }]),
    ).toBe('## What does an index do?')
  })

  it('uses the British spelling and keeps the capital letter', () => {
    const repaired = repairProse('The Color and the behavior.', [
      { check: 'Grammar.GrammarSpelling', line: 1 },
    ])

    expect(repaired).toBe('The Colour and the behaviour.')
  })

  it('deletes a paragraph label', () => {
    const repaired = repairProse('**Evidence.** The trade is visible in the plan.', [
      { check: 'Grammar.GrammarLabel', line: 1 },
    ])

    expect(repaired).toBe('The trade is visible in the plan.')
  })

  it('deletes an opening and capitalises what follows', () => {
    expect(
      repairProse('Sure, I can write that to a page.', [
        { check: 'Grammar.GrammarOpener', line: 1 },
      ]),
    ).toBe('I can write that to a page.')
    expect(
      repairProse('Sure, the system shall store the centre.', [
        { check: 'Grammar.GrammarOpener', line: 1 },
      ]),
    ).toBe('The system shall store the centre.')
    expect(
      repairProse('Right, the panel lists the 3 groups.', [
        { check: 'Grammar.GrammarOpener', line: 1 },
      ]),
    ).toBe('The panel lists the 3 groups.')
    expect(
      repairProse('Right - the row is placed under the label.', [
        { check: 'Grammar.GrammarOpener', line: 1 },
      ]),
    ).toBe('The row is placed under the label.')
  })

  it('writes per cent and repairs a hedge without losing the number', () => {
    const repaired = repairProse('It is important to note that 50% of the rows were missing.', [
      { check: 'Grammar.GrammarHedge', line: 1 },
      { check: 'Grammar.GrammarPercent', line: 1 },
    ])

    expect(repaired).toBe('50 per cent of the rows were missing.')
  })

  it('turns an em dash into a full stop when a capital letter follows', () => {
    const line = '**FR-1 — One record per employee.** The system must hold one record.'
    expect(repairProse(line, [{ check: 'Grammar.GrammarEmDash', line: 1 }])).toBe(
      '**FR-1. One record per employee.** The system must hold one record.',
    )
  })

  it('turns an em dash into a comma when the sentence carries on', () => {
    const line = 'The export wrote 4,000 rows — 36,000 short.'
    expect(repairProse(line, [{ check: 'Grammar.GrammarEmDash', line: 1 }])).toBe(
      'The export wrote 4,000 rows, 36,000 short.',
    )
  })

  it('leaves the word that joins 2 clauses to the writer', () => {
    const line = 'The third is drift, and it is the one that hurts.'
    expect(
      repairProse(line, [{ check: 'Grammar.GrammarCommaAnd', line: 1, match: ', and ' }]),
    ).toBe(line)
  })

  it('puts the negative on the verb, where a person puts it', () => {
    expect(
      repairProse('The rows that need no retry pass.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'need no' },
      ]),
    ).toBe("The rows that don't need any retry pass.")
  })

  it('puts the negative on the verb in every phrase on the line', () => {
    expect(
      repairProse('The rows need no retry, the columns need no default.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'need no' },
      ]),
    ).toBe("The rows don't need any retry, the columns don't need any default.")
  })

  it('leaves a phrase that no replacement covers', () => {
    const line = 'The job needs no retry.'
    expect(
      repairProse(line, [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'needs no' },
      ]),
    ).toBe(line)
  })

  it('writes the contraction in place of the full form', () => {
    expect(
      repairProse('It does not matter.', [
        { check: 'Grammar.GrammarContraction', line: 1, match: 'does not' },
      ]),
    ).toBe("It doesn't matter.")
  })

  it('keeps the capital letter when the full form opens the sentence', () => {
    expect(
      repairProse('Does not matter.', [
        { check: 'Grammar.GrammarContraction', line: 1, match: 'Does not' },
      ]),
    ).toBe("Doesn't matter.")
  })

  it('replaces the word that a rule reported, whatever its case', () => {
    expect(
      repairProse('The tool wants the row, and Wants it badly.', [
        { check: 'Grammar.GrammarBannedWord', line: 1, match: 'wants' },
      ]),
    ).toBe('The tool requires the row, and Requires it badly.')
  })

  it('puts the article right when the word becomes incorrect', () => {
    expect(
      repairProse('A wrong word costs a minute.', [
        { check: 'Grammar.GrammarBannedWord', line: 1, match: 'wrong' },
      ]),
    ).toBe('An incorrect word costs a minute.')
  })

  it('writes does not fit in place of misfits', () => {
    expect(
      repairProse('The label misfits the column.', [
        { check: 'Grammar.GrammarBannedWord', line: 1, match: 'misfits' },
      ]),
    ).toBe("The label doesn't fit the column.")
  })

  it('leaves a fault that no repair covers', () => {
    const line = 'The README holds the list.'
    expect(repairProse(line, [{ check: 'Grammar.GrammarBannedWord', line: 1 }])).toBe(line)
  })

  it('changes only the reported line', () => {
    const text = 'The color of the page.\nThe color of the row.'
    expect(repairProse(text, [{ check: 'Grammar.GrammarSpelling', line: 2 }])).toBe(
      'The color of the page.\nThe colour of the row.',
    )
  })
})
