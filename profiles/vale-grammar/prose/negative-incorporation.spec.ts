import { describe, expect, it } from 'vitest'
import { repairProse, type ProseAlert } from './repair-prose'

/** The words that Vale reports for this rule, which the repair works from. */
const reported = (match: string): readonly ProseAlert[] => [
  { check: 'Grammar.GrammarNegativeIncorporation', line: 1, match },
]

describe('the negative that sits on the noun phrase', () => {
  it('writes the negative on the verb for builds no', () => {
    expect(repairProse('The job builds no artefacts.', reported('builds no'))).toBe(
      "The job doesn't build any artefacts.",
    )
  })

  it('writes the negative on the verb for every verb the rule reports', () => {
    expect(repairProse('The query sees no cache.', reported('sees no'))).toBe(
      "The query doesn't see any cache.",
    )
    expect(repairProse('The job requires no retry.', reported('requires no'))).toBe(
      "The job doesn't require any retry.",
    )
    expect(repairProse('The review finds no faults.', reported('finds no'))).toBe(
      "The review doesn't find any faults.",
    )
  })

  it('writes the negative on the verb for a plural subject', () => {
    expect(repairProse('The jobs write no log.', reported('write no'))).toBe(
      "The jobs don't write any log.",
    )
  })

  it('writes the negative on every phrase on the line', () => {
    expect(
      repairProse('The rows need no retry, the columns need no default.', reported('need no')),
    ).toBe("The rows don't need any retry, the columns don't need any default.")
  })

  it('keeps the capital letter when the phrase opens the sentence', () => {
    expect(repairProse('Sees no cache.', reported('Sees no'))).toBe("Doesn't see any cache.")
    expect(repairProse('Leaks nothing.', reported('Leaks nothing'))).toBe("Doesn't leak anything.")
  })

  it('leaves a longer word that starts with the phrase alone', () => {
    expect(repairProse('The panel sees no hits, and the log sees none.', reported('sees no'))).toBe(
      "The panel doesn't see any hits, and the log sees none.",
    )
  })

  it('changes only the phrase that the rule reported', () => {
    expect(
      repairProse('The job builds no artefacts. There is no record.', reported('builds no')),
    ).toBe("The job doesn't build any artefacts. There is no record.")
  })

  it('finds the base form of the verb it moves the negative to', () => {
    expect(repairProse('It carries nothing.', reported('carries nothing'))).toBe(
      "It doesn't carry anything.",
    )
    expect(repairProse('It has nothing.', reported('has nothing'))).toBe(
      "It doesn't have anything.",
    )
    expect(repairProse('It goes nothing.', reported('goes nothing'))).toBe(
      "It doesn't go anything.",
    )
  })

  it('negates a copula with its own form', () => {
    expect(repairProse('There is nothing to lose.', reported('is nothing'))).toBe(
      "There isn't anything to lose.",
    )
    expect(repairProse('There was nothing to lose.', reported('was nothing'))).toBe(
      "There wasn't anything to lose.",
    )
  })

  it('leaves a report that does not name the verb alone', () => {
    const line = 'The tool leaks nothing.'
    expect(repairProse(line, reported('nothing'))).toBe(line)
  })
})
