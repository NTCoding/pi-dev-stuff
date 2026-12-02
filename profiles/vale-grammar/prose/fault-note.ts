import { basename } from 'node:path'
import type { ProseAlert } from './repair-prose'

function ruleLabel(check: string): string {
  return check.slice(check.lastIndexOf('.') + 1)
}

/**
 * The note the agent receives after a write. It names the faults a script
 * cannot repair and asks for those sentences only, so the agent has no reason
 * to touch the rest of the document.
 */
export function buildFaultNote(
  filePath: string,
  alerts: readonly ProseAlert[],
  restored = false,
): string {
  const count = alerts.length === 1 ? '1 fault' : `${alerts.length} faults`
  const heading = `The Vale check found ${count} in ${basename(filePath)} that cannot be repaired by any script.`
  const restoredLine = restored
    ? ['Your last change added faults, so the document was put back to the version before it.', '']
    : []
  const instruction = [
    'Rewrite only the sentences shown below.',
    'Do not change any other sentence, heading, list or code block in the document.',
    'If a repair is required anywhere else, leave it alone.',
    'The check runs on every page you write, so avoid the same mistakes for the rest of the session rather than only on this page.',
  ].join(' ')
  const faults = alerts.map((alert) => {
    const words = alert.match ? `"${alert.match}", ` : ''
    const advice = alert.message ?? 'rewrite the sentence so the rule passes'
    return `- line ${alert.line}, ${words}${ruleLabel(alert.check)}: ${advice}`
  })
  return [heading, '', ...restoredLine, instruction, '', ...faults].join('\n')
}
