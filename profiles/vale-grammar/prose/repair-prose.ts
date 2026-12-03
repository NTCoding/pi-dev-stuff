import {
  matchCase,
  phraseReplacements,
  replaceThePhrasesOnTheLine,
  type PhraseReplacement,
} from './phrase-replacements'

export type ProseAlert = Readonly<{
  /** The Vale check that reported the fault, such as "Editorial.GrammarEmoji". */
  check: string
  /** The line the fault sits on, counting from 1. */
  line: number
  /** The message the rule writes, which says what to do about the fault. */
  message?: string
  /** The words Vale matched, so the note can point at the fault itself. */
  match?: string
}>

type LineRepair = (line: string) => string

const emojiPattern = /\p{Emoji_Presentation}/gu
const labelPattern = /^\s*\*\*(?:Explain|Evidence|Point)\.\*\*\s*/
const openerPattern = /^(?:(?:Sure|Great question|Thanks|Thank you)\b[.,!]?|Right\s*[.,:;—–-])\s*/i
const hedgePatterns: readonly RegExp[] = [
  /\b(?:and\s+)?it is important to note that\s+/gi,
  /\b(?:and\s+)?it should be noted that\s+/gi,
  /\bplease note that\s+/gi,
]
const respellings: readonly (readonly [string, string])[] = [
  ['behavior', 'behaviour'],
  ['center', 'centre'],
  ['color', 'colour'],
  ['judgment', 'judgement'],
  ['license', 'licence'],
  ['organize', 'organise'],
]

/**
 * A newspaper writes a full stop where a dash starts a new thought with a
 * capital letter, and a comma where it continues the same sentence.
 */
const emDashPattern = /(\S)\s*—\s*(\S)/g

function ruleName(check: string): string {
  const name = check.slice(check.lastIndexOf('.') + 1)
  return name.length > 0 ? name : check
}

/** Tidies the gap left by a deletion, without touching the indent of a list. */
function tidySpaces(line: string): string {
  return line.replaceAll(/(\S) {2,}/g, '$1 ').replaceAll(/ ([,.;:])/g, '$1')
}

const removeEmoji: LineRepair = (line) => tidySpaces(line.replaceAll(emojiPattern, ''))

const removeLabel: LineRepair = (line) => line.replace(labelPattern, '')

const removeOpener: LineRepair = (line) => {
  const opener = openerPattern.exec(line)
  if (!opener) {
    return line
  }
  const rest = line.slice(opener[0].length)
  const first = rest.charAt(0)
  return first.toUpperCase() + rest.slice(1)
}

const removeHedges: LineRepair = (line) =>
  tidySpaces(hedgePatterns.reduce((current, pattern) => current.replace(pattern, ''), line))

/**
 * "Not X, a Y" opens with a fragment that has no subject. "Rather than X, a Y"
 * names what the sentence sets the thing against, so the thought stands on its
 * own.
 */
const writeRatherThan: LineRepair = (line) =>
  line.replaceAll(/\bNot ([^,.\n]{1,60}), (an? )/g, 'Rather than $1, $2')

const respell: LineRepair = (line) =>
  respellings.reduce((current, [british, american]) => {
    const pattern = new RegExp(british, 'gi')
    return current.replace(pattern, (match: string) => matchCase(american, match))
  }, line)

const writePerCent: LineRepair = (line) => tidySpaces(line.replaceAll('%', ' per cent'))

/** Vale reports the words as the page spells them, so the case is not compared. */
function reportedReplacements(alerts: readonly ProseAlert[]): readonly PhraseReplacement[] {
  return phraseReplacements.filter(({ phrase }) =>
    alerts.some((alert) => alert.match?.trim().toLowerCase() === phrase),
  )
}

/**
 * "incorrect" opens on a vowel sound while "wrong" does not, so a sentence that
 * swapped one for the other needs its article put right.
 */
function repairTheIncorrectArticle(line: string): string {
  return line.replaceAll(/\b([Aa]) incorrect\b/g, '$1n incorrect')
}

const repairEmDash: LineRepair = (line) =>
  line.replaceAll(emDashPattern, (_match: string, before: string, after: string) =>
    after === after.toUpperCase() && after !== after.toLowerCase()
      ? `${before}. ${after}`
      : `${before}, ${after}`,
  )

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
 * Puts the negative on the verb, where a person puts it. A copula takes its own
 * negation, so "is nothing" becomes "isn't anything" rather than "doesn't be
 * anything".
 */
const putTheNegativeOnTheVerb: LineRepair = (line) =>
  line.replaceAll(/\b(\w+) nothing\b/gi, (match: string, verb: string) => {
    const lower = verb.toLowerCase()
    if (lower === 'is' || lower === 'was') {
      return matchCase(`${lower}n't anything`, match)
    }
    return matchCase(`doesn't ${baseForm(verb)} anything`, match)
  })

const repairsByRule: readonly (readonly [string, LineRepair])[] = [
  ['GrammarNegativeIncorporation', putTheNegativeOnTheVerb],
  ['GrammarEmoji', removeEmoji],
  ['GrammarEmDash', repairEmDash],
  ['GrammarLabel', removeLabel],
  ['GrammarOpener', removeOpener],
  ['GrammarHedge', removeHedges],
  ['GrammarSpelling', respell],
  ['GrammarPercent', writePerCent],
  ['GrammarRatherThan', writeRatherThan],
]

function repairLine(line: string, alerts: readonly ProseAlert[]): string {
  const rules = new Set(alerts.map((alert) => ruleName(alert.check)))
  const withTheRuleRepairs = repairsByRule.reduce(
    (current, [rule, repair]) => (rules.has(rule) ? repair(current) : current),
    line,
  )
  return repairTheIncorrectArticle(
    replaceThePhrasesOnTheLine(withTheRuleRepairs, reportedReplacements(alerts)),
  )
}

function alertsOnLine(alerts: readonly ProseAlert[], line: number): readonly ProseAlert[] {
  return alerts.filter((alert) => alert.line === line)
}

/**
 * The faults a script cannot fix, which are the faults whose line came
 * through the repair unchanged.
 */
export function unrepairedAlerts(
  before: string,
  after: string,
  alerts: readonly ProseAlert[],
): readonly ProseAlert[] {
  const linesBefore = before.split('\n')
  const linesAfter = after.split('\n')
  return alerts.filter((alert) => linesBefore[alert.line - 1] === linesAfter[alert.line - 1])
}

export function repairProse(text: string, alerts: readonly ProseAlert[]): string {
  if (alerts.length === 0) {
    return text
  }
  return text
    .split('\n')
    .map((line, index) => repairLine(line, alertsOnLine(alerts, index + 1)))
    .join('\n')
}
