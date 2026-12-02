import { describe, expect, it } from 'vitest'
import { repairProse } from './repair-prose'

describe('repairing prose', () => {
  it('deletes an emoji from the line that reported it', () => {
    expect(
      repairProse('## ❓ What does an index do?', [{ check: 'Grammar.GrammarEmoji', line: 1 }])
        .text,
    ).toBe('## What does an index do?')
  })

  it('uses the British spelling and keeps the capital letter', () => {
    const repaired = repairProse('The Color and the behavior.', [
      { check: 'Grammar.GrammarSpelling', line: 1 },
    ])

    expect(repaired.text).toBe('The Colour and the behaviour.')
  })

  it('deletes a paragraph label', () => {
    const repaired = repairProse('**Evidence.** The trade is visible in the plan.', [
      { check: 'Grammar.GrammarLabel', line: 1 },
    ])

    expect(repaired.text).toBe('The trade is visible in the plan.')
  })

  it('deletes an opening and capitalises what follows', () => {
    expect(
      repairProse('Sure, I can write that to a page.', [
        { check: 'Grammar.GrammarOpener', line: 1 },
      ]).text,
    ).toBe('I can write that to a page.')
    expect(
      repairProse('Sure, the system shall store the centre.', [
        { check: 'Grammar.GrammarOpener', line: 1 },
      ]).text,
    ).toBe('The system shall store the centre.')
    expect(
      repairProse('Right, the panel lists the 3 groups.', [
        { check: 'Grammar.GrammarOpener', line: 1 },
      ]).text,
    ).toBe('The panel lists the 3 groups.')
    expect(
      repairProse('Right - the row is placed under the label.', [
        { check: 'Grammar.GrammarOpener', line: 1 },
      ]).text,
    ).toBe('The row is placed under the label.')
  })

  it('writes per cent and repairs a hedge without losing the number', () => {
    const repaired = repairProse('It is important to note that 50% of the rows were missing.', [
      { check: 'Grammar.GrammarHedge', line: 1 },
      { check: 'Grammar.GrammarPercent', line: 1 },
    ])

    expect(repaired.text).toBe('50 per cent of the rows were missing.')
  })

  it('turns an em dash into a full stop when a capital letter follows', () => {
    const line = '**FR-1 — One record per employee.** The system must hold one record.'
    expect(repairProse(line, [{ check: 'Grammar.GrammarEmDash', line: 1 }]).text).toBe(
      '**FR-1. One record per employee.** The system must hold one record.',
    )
  })

  it('turns an em dash into a comma when the sentence carries on', () => {
    const line = 'The export wrote 4,000 rows — 36,000 short.'
    expect(repairProse(line, [{ check: 'Grammar.GrammarEmDash', line: 1 }]).text).toBe(
      'The export wrote 4,000 rows, 36,000 short.',
    )
  })

  it('writes ", while" in place of the ", and" that Vale reported', () => {
    expect(
      repairProse('The rule bans one form, and the other 3 still pass.', [
        { check: 'Grammar.GrammarCommaAnd', line: 1, match: ', and ' },
      ]).text,
    ).toBe('The rule bans one form, while the other 3 still pass.')
  })

  it('repairs every ", and" on the line', () => {
    expect(
      repairProse('The rule bans one form, and it keeps the noun, and it keeps the verb.', [
        { check: 'Grammar.GrammarCommaAnd', line: 1, match: ', and ' },
      ]).text,
    ).toBe('The rule bans one form, while it keeps the noun, while it keeps the verb.')
  })

  it('leaves a phrase that Vale did not report', () => {
    const line = 'The rule bans one form, and the other 3 still pass.'
    expect(
      repairProse(line, [{ check: 'Grammar.GrammarCommaAnd', line: 1, match: ', with ' }]).text,
    ).toBe(line)
  })

  it('puts the negative on the verb, where a person puts it', () => {
    expect(
      repairProse('The rows that need no retry pass.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'need no' },
      ]).text,
    ).toBe("The rows that don't need any retry pass.")
  })

  it('puts the negative on the verb in every phrase on the line', () => {
    expect(
      repairProse('The rows need no retry, the columns need no default.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'need no' },
      ]).text,
    ).toBe("The rows don't need any retry, the columns don't need any default.")
  })

  it('leaves a phrase that no replacement covers', () => {
    const line = 'The job needs no retry.'
    expect(
      repairProse(line, [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'needs no' },
      ]).text,
    ).toBe(line)
  })

  it('leaves a fault that no repair covers', () => {
    const line = 'The README holds the list.'
    expect(repairProse(line, [{ check: 'Grammar.GrammarBannedWord', line: 1 }]).text).toBe(line)
  })

  it('changes only the reported line', () => {
    const text = 'The color of the page.\nThe color of the row.'
    expect(repairProse(text, [{ check: 'Grammar.GrammarSpelling', line: 2 }]).text).toBe(
      'The color of the page.\nThe colour of the row.',
    )
  })
})

describe('the connections a repair chooses', () => {
  it('reports the connection it wrote, so the writer can replace it', () => {
    const repaired = repairProse('The rule bans one form, and the other 3 still pass.', [
      { check: 'Grammar.GrammarCommaAnd', line: 1, match: ', and ' },
    ])

    expect(repaired.chosenConnections).toStrictEqual([
      { line: 1, phrase: ', and', replacement: ', while' },
    ])
  })

  it('reports the line that each connection was written on', () => {
    const text =
      'The rule bans one form, and the other 3 pass.\nThe page loads, and the table renders.'
    const repaired = repairProse(text, [
      { check: 'Grammar.GrammarCommaAnd', line: 1, match: ', and ' },
      { check: 'Grammar.GrammarCommaAnd', line: 2, match: ', and ' },
    ])

    expect(repaired.chosenConnections.map((connection) => connection.line)).toStrictEqual([1, 2])
  })

  it('reports no connection when the repair only puts a phrase into its form', () => {
    const repaired = repairProse('The rows that need no retry pass.', [
      { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'need no' },
    ])

    expect(repaired.text).toBe("The rows that don't need any retry pass.")
    expect(repaired.chosenConnections).toStrictEqual([])
  })

  it('reports no connection when no rule reported one', () => {
    expect(repairProse('The README holds the list.', []).chosenConnections).toStrictEqual([])
  })
})
