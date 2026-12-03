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

  it('writes Rather than in place of a sentence that opens with Not', () => {
    expect(
      repairProse('Not an empty queue, a full one.', [
        { check: 'Grammar.GrammarRatherThan', line: 1, match: 'Not an empty queue, a ' },
      ]),
    ).toBe('Rather than an empty queue, a full one.')
  })

  it('leaves the word that joins 2 clauses to the writer', () => {
    const line = 'The third is drift, and it is the one that hurts.'
    expect(
      repairProse(line, [{ check: 'Grammar.GrammarCommaAnd', line: 1, match: ', and ' }]),
    ).toBe(line)
  })

  it('puts the negative on the verb when the noun carries it', () => {
    expect(
      repairProse('The tool leaks nothing.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'leaks nothing' },
      ]),
    ).toBe("The tool doesn't leak anything.")
  })

  it('finds the base form of the verb it moves the negative to', () => {
    const alert = { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'nothing' }
    expect(repairProse('It carries nothing.', [alert])).toBe("It doesn't carry anything.")
    expect(repairProse('It has nothing.', [alert])).toBe("It doesn't have anything.")
    expect(repairProse('It goes nothing.', [alert])).toBe("It doesn't go anything.")
  })

  it('negates a copula with its own form', () => {
    const alert = { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'nothing' }
    expect(repairProse('There is nothing to lose.', [alert])).toBe("There isn't anything to lose.")
    expect(repairProse('There was nothing to lose.', [alert])).toBe(
      "There wasn't anything to lose.",
    )
  })

  it('keeps the capital letter when the phrase opens the sentence', () => {
    expect(
      repairProse('Leaks nothing.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'Leaks nothing' },
      ]),
    ).toBe("Doesn't leak anything.")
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
