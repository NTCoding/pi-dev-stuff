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

/**
 * The fix belongs to a phrase rather than to a rule, so a rule holds as many
 * phrases as the construction has. Vale reports the words it matched, so the
 * phrase is only replaced when a rule reported that phrase on the line.
 *
 * "while" is the connection that fits most of the places a comma followed by
 * "and" turns up, because the second half usually contrasts with the first.
 * Where it doesn't, the agent rewrites the clause. The negator belongs on the
 * verb, and the noun takes "any" after it.
 */
const replacementsByPhrase: readonly (readonly [string, string])[] = [
  [', and', ', while'],
  ['need no', "don't need any"],
]

function replaceThePhrasesOnTheLine(line: string, alerts: readonly ProseAlert[]): string {
  return replacementsByPhrase.reduce(
    (current, [phrase, replacement]) =>
      alerts.some((alert) => alert.match?.trim() === phrase)
        ? current.replaceAll(phrase, replacement)
        : current,
    line,
  )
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
  return replaceThePhrasesOnTheLine(withTheRuleRepairs, alerts)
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
