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

function matchCase(replacement: string, original: string): string {
  const first = original.charAt(0)
  const isCapital =
    first.length > 0 && first === first.toUpperCase() && first !== first.toLowerCase()
  return isCapital ? replacement.charAt(0).toUpperCase() + replacement.slice(1) : replacement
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

const respell: LineRepair = (line) =>
  respellings.reduce((current, [british, american]) => {
    const pattern = new RegExp(british, 'gi')
    return current.replace(pattern, (match: string) => matchCase(american, match))
  }, line)

const writePerCent: LineRepair = (line) => tidySpaces(line.replaceAll('%', ' per cent'))

type PhraseReplacement = Readonly<{
  phrase: string
  replacement: string
}>

/**
 * The fix belongs to a phrase rather than to a rule, so a rule holds as many
 * phrases as the construction has. Vale reports the words it matched, so the
 * phrase is only replaced when a rule reported that phrase on the line.
 *
 * Only a form is put right here. The word that joins 2 clauses is not, because
 * it depends on what the sentence means: "and", "which", "then", "so" and
 * "because" all fit somewhere, and a script that writes one of them breaks the
 * sentences where another belongs. The fault note asks the writer for that
 * word instead.
 */
const phraseReplacements: readonly PhraseReplacement[] = [
  { phrase: 'need no', replacement: "don't need any" },
  { phrase: 'misfits', replacement: "doesn't fit" },
  { phrase: 'wants', replacement: 'requires' },
  { phrase: 'wrong', replacement: 'incorrect' },
  { phrase: 'cannot', replacement: "can't" },
  { phrase: 'can not', replacement: "can't" },
  { phrase: 'could not', replacement: "couldn't" },
  { phrase: 'did not', replacement: "didn't" },
  { phrase: 'do not', replacement: "don't" },
  { phrase: 'does not', replacement: "doesn't" },
  { phrase: 'had not', replacement: "hadn't" },
  { phrase: 'has not', replacement: "hasn't" },
  { phrase: 'have not', replacement: "haven't" },
  { phrase: 'is not', replacement: "isn't" },
  { phrase: 'should not', replacement: "shouldn't" },
  { phrase: 'was not', replacement: "wasn't" },
  { phrase: 'were not', replacement: "weren't" },
  { phrase: 'will not', replacement: "won't" },
  { phrase: 'would not', replacement: "wouldn't" },
]

/** Vale reports the words as the page spells them, so the case is not compared. */
function reportedReplacements(alerts: readonly ProseAlert[]): readonly PhraseReplacement[] {
  return phraseReplacements.filter(({ phrase }) =>
    alerts.some((alert) => alert.match?.trim().toLowerCase() === phrase),
  )
}

function escapeForRegExp(phrase: string): string {
  return phrase.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Replaces every phrase a rule reported, whatever its case. A word that opens a
 * sentence keeps its capital letter, so a replacement never starts a sentence
 * in lower case.
 */
function replaceThePhrasesOnTheLine(
  line: string,
  replacements: readonly PhraseReplacement[],
): string {
  return replacements.reduce(
    (current, { phrase, replacement }) =>
      current.replaceAll(new RegExp(escapeForRegExp(phrase), 'gi'), (match: string) =>
        matchCase(replacement, match),
      ),
    line,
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

const repairsByRule: readonly (readonly [string, LineRepair])[] = [
  ['GrammarEmoji', removeEmoji],
  ['GrammarEmDash', repairEmDash],
  ['GrammarLabel', removeLabel],
  ['GrammarOpener', removeOpener],
  ['GrammarHedge', removeHedges],
  ['GrammarSpelling', respell],
  ['GrammarPercent', writePerCent],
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
