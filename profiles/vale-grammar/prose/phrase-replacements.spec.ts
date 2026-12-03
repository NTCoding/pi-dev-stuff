import { describe, expect, it } from 'vitest'
import { repairProse } from './repair-prose'

describe('the words a repair chooses', () => {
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

  it('writes the negative on the verb for needs no', () => {
    expect(
      repairProse('The job needs no retry.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'needs no' },
      ]),
    ).toBe("The job doesn't need any retry.")
  })

  it('leaves a phrase that no replacement covers', () => {
    const line = 'The job requires no retry.'
    expect(
      repairProse(line, [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'requires no' },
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

  it('writes does not fit in place of misfits', () => {
    expect(
      repairProse('The label misfits the column.', [
        { check: 'Grammar.GrammarBannedWord', line: 1, match: 'misfits' },
      ]),
    ).toBe("The label doesn't fit the column.")
  })
})
