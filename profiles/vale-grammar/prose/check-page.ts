import { readFile, writeFile } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { withFileMutationQueue, type ExtensionAPI } from '@earendil-works/pi-coding-agent'
import { buildFaultNote } from './fault-note'
import { KeptVersions, shouldRestoreTheKeptVersion } from './keep-the-good-version'
import { repairProse, type ProseAlert } from './repair-prose'
import { buildRepairNote } from './repair-note'
import { readProseAlerts } from './run-vale'
import { longSectionAlerts } from './section-length'

const toolsThatWriteAFile: ReadonlySet<string> = new Set(['write', 'edit'])

/**
 * Vale reads one paragraph at a time, so it cannot see that a section runs
 * long. The sections are counted here, and the faults they add reach the agent
 * in the same note as the faults Vale found.
 */
async function readAllAlerts(configPath: string, filePath: string): Promise<readonly ProseAlert[]> {
  const [valeAlerts, markdown] = await Promise.all([
    readProseAlerts(configPath, filePath),
    readFile(filePath, 'utf8'),
  ])
  return [...valeAlerts, ...longSectionAlerts(markdown)]
}

/** Joins the notes an agent has to read, and reports no note when there are none. */
function joinNotes(notes: readonly (string | undefined)[]): string | undefined {
  const written = notes.filter((note) => note !== undefined)
  return written.length === 0 ? undefined : written.join('\n\n')
}

/**
 * Repairs what a rule can prove, and keeps the version with the fewest faults.
 * A write that leaves more faults than the kept version is put back, and the
 * agent is told why. Every repair that chose a word reaches the agent too,
 * because a script cannot know whether the word fits the sentence.
 */
async function checkDocument(
  configPath: string,
  filePath: string,
  versions: KeptVersions,
): Promise<string | undefined> {
  return withFileMutationQueue(filePath, async () => {
    const written = await readFile(filePath, 'utf8')
    const alerts = [...(await readProseAlerts(configPath, filePath)), ...longSectionAlerts(written)]
    const repaired = repairProse(written, alerts)
    const repairChangedTheText = repaired.text !== written
    if (repairChangedTheText) {
      await writeFile(filePath, repaired.text, 'utf8')
    }
    // A repair edits the line that a rule reported, so the report is not proof
    // that the rule passes now. The repaired document is read again, because a
    // fault the repair did not fix has to reach the agent.
    const leftover = repairChangedTheText ? await readAllAlerts(configPath, filePath) : alerts
    const kept = versions.read(filePath)

    if (kept && shouldRestoreTheKeptVersion(kept, leftover.length)) {
      await writeFile(filePath, kept.text, 'utf8')
      const keptAlerts = await readAllAlerts(configPath, filePath)
      return keptAlerts.length === 0 ? undefined : buildFaultNote(filePath, keptAlerts, true)
    }

    versions.keep(filePath, repaired.text, leftover.length)
    return joinNotes([
      repaired.chosenConnections.length === 0
        ? undefined
        : buildRepairNote(filePath, repaired.chosenConnections),
      leftover.length === 0 ? undefined : buildFaultNote(filePath, leftover),
    ])
  })
}

/**
 * Checks a Markdown document after the agent writes it, and returns the faults
 * a script cannot repair in the tool result.
 */
export function installPageCheck(pi: ExtensionAPI, profileRoot: string): void {
  const configPath = join(profileRoot, '.vale.ini')
  const versions = new KeptVersions()
  pi.on('tool_result', async (event, context) => {
    try {
      if (!toolsThatWriteAFile.has(event.toolName)) {
        return undefined
      }
      const target = event.input['path']
      if (typeof target !== 'string' || !target.endsWith('.md')) {
        return undefined
      }
      const filePath = isAbsolute(target) ? target : resolve(context.cwd, target)
      const note = await checkDocument(configPath, filePath, versions)
      if (!note) {
        return undefined
      }
      return {
        content: [...event.content, { type: 'text' as const, text: note }],
      }
    } catch {
      return undefined
    }
  })
}
