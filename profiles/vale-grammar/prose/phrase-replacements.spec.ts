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

  it('writes the negative on the verb for see no', () => {
    expect(
      repairProse('The reviewers see no reason to wait.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'see no' },
      ]),
    ).toBe("The reviewers don't see any reason to wait.")
  })

  it('writes the negative on the verb for sees no', () => {
    expect(
      repairProse('The query sees no cache.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'sees no' },
      ]),
    ).toBe("The query doesn't see any cache.")
  })

  it('writes the negative on the verb for writes no', () => {
    expect(
      repairProse('The job writes no log.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'writes no' },
      ]),
    ).toBe("The job doesn't write any log.")
  })

  it('writes the negative on the verb for write no', () => {
    expect(
      repairProse('The jobs write no log.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'write no' },
      ]),
    ).toBe("The jobs don't write any log.")
  })

  it('keeps the capital letter for sees no that opens the sentence', () => {
    expect(
      repairProse('Sees no cache.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'Sees no' },
      ]),
    ).toBe("Doesn't see any cache.")
  })

  it('leaves a longer word that starts with the phrase alone', () => {
    expect(
      repairProse('The panel sees no hits, and the log sees none.', [
        { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match: 'sees no' },
      ]),
    ).toBe("The panel doesn't see any hits, and the log sees none.")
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
