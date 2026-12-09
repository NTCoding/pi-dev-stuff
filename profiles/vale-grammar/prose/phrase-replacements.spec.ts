import { describe, expect, it } from 'vitest'
import { repairProse } from './repair-prose'

describe('the words a repair chooses', () => {
  it('writes the contraction in place of the full form', () => {
    expect(
      repairProse('It does not matter.', [
        { check: 'Grammar.GrammarContraction', line: 1, match: 'does not' },
      ]),
    ).toBe("It doesn't matter.")
  })

  it('writes the contraction in place of that is', () => {
    expect(
      repairProse('That is the row that fails.', [
        { check: 'Grammar.GrammarContraction', line: 1, match: 'That is' },
      ]),
    ).toBe("That's the row that fails.")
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

  it('puts the phrase that shows most in its natural order', () => {
    expect(
      repairProse('The hot path is where it shows most.', [
        { check: 'Grammar.GrammarReplacedPhrase', line: 1, match: 'is where it shows most' },
      ]),
    ).toBe("The hot path is where it's most noticeable.")
  })

  it('writes each item on one line', () => {
    expect(
      repairProse('Write the steps, one line each.', [
        { check: 'Grammar.GrammarReplacedPhrase', line: 1, match: 'one line each' },
      ]),
    ).toBe('Write the steps, each on one line.')
  })

  it('writes whichever in place of which after because', () => {
    expect(
      repairProse('The branch differs because which one runs depends on the flag.', [
        { check: 'Grammar.GrammarReplacedPhrase', line: 1, match: 'because which' },
      ]),
    ).toBe('The branch differs because whichever one runs depends on the flag.')
  })

  it('leaves a phrase that already reads whichever alone', () => {
    const line = 'The branch differs because whichever one runs depends on the flag.'
    expect(
      repairProse(line, [
        { check: 'Grammar.GrammarReplacedPhrase', line: 1, match: 'because which' },
      ]),
    ).toBe(line)
  })

  it('writes does not fit in place of misfits', () => {
    expect(
      repairProse('The label misfits the column.', [
        { check: 'Grammar.GrammarBannedWord', line: 1, match: 'misfits' },
      ]),
    ).toBe("The label doesn't fit the column.")
  })
})
