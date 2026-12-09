import { replaceThePhrasesOnTheLine } from './phrase-replacements'
import type { ProseAlert } from './repair-prose'

/**
 * The base form of a verb that carries the negative on the noun, so that
 * "leaks nothing" can be written as "doesn't leak anything".
 */
function baseForm(thirdPerson: string): string {
  const verb = thirdPerson.toLowerCase()
  if (verb === 'has') {
    return 'have'
  }
  if (verb.endsWith('ies')) {
    return `${verb.slice(0, -3)}y`
  }
  if (/(?:sses|shes|ches|xes|zes|oes)$/.test(verb)) {
    return verb.slice(0, -2)
  }
  return verb.slice(0, -1)
}

/**
 * The verb negated where a person puts the negative. A copula takes its own
 * negation, so "is nothing" becomes "isn't anything" rather than "doesn't be
 * anything".
 */
function negateTheVerb(verb: string): string {
  const lower = verb.toLowerCase()
  if (lower === 'is' || lower === 'was') {
    return `${lower}n't`
  }
  if (lower.endsWith('s')) {
    return `doesn't ${baseForm(verb)}`
  }
  return `don't ${lower}`
}

/**
 * Vale reports the words that carry the negative, so the repair works from the
 * report. The rule holds the list of verbs and the words that a person writes
 * this way, and a pattern here would have to repeat both.
 */
function putTheNegativeOnTheNounPhrase(line: string, reported: string): string {
  const words = reported.split(' ')
  const [verb, head] = words
  if (words.length !== 2 || verb === undefined || head === undefined) {
    return line
  }
  const anything = head === 'no' ? 'any' : 'anything'
  return replaceThePhrasesOnTheLine(line, [
    { phrase: reported, replacement: `${negateTheVerb(verb)} ${anything}` },
  ])
}

/** Writes every negative that the rule reported on the line on its verb. */
export function putTheNegativeOnTheVerb(line: string, alerts: readonly ProseAlert[]): string {
  return alerts.reduce(
    (current, alert) =>
      alert.match === undefined ? current : putTheNegativeOnTheNounPhrase(current, alert.match),
    line,
  )
}
