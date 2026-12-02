import { basename } from 'node:path'
import type { ChosenConnection } from './repair-prose'

/**
 * The note the agent receives after a repair that chose a word. A script can
 * only write the connection that fits most often, so the writer has to say
 * whether it fits the sentence. Without this note the repair would look like
 * the agent's own wording.
 */
export function buildRepairNote(
  filePath: string,
  connections: readonly ChosenConnection[],
): string {
  const count = connections.length === 1 ? '1 sentence' : `${connections.length} sentences`
  const heading = `The Vale check rewrote ${count} in ${basename(filePath)}, because a script can only write the connection that fits most often.`
  const instruction = [
    'Read each sentence below, and keep the new connection only where it says how the 2 halves relate.',
    'Where it does not, write the connection that fits, such as but, so or because, or start a new sentence.',
    'Do not change any other sentence, heading, list or code block.',
  ].join(' ')
  const rewrites = connections.map(
    (connection) =>
      `- line ${connection.line}: "${connection.phrase.trim()}" became "${connection.replacement.trim()}"`,
  )
  return [heading, '', instruction, '', ...rewrites].join('\n')
}
