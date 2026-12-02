import { readFile, writeFile } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import {
  withFileMutationQueue,
  type CustomMessageEntryDraft,
  type ExtensionAPI,
} from '@earendil-works/pi-coding-agent'
import { buildFaultNote } from './fault-note'
import { KeptVersions, shouldRestoreTheKeptVersion } from './keep-the-good-version'
import { repairProse, type ProseAlert } from './repair-prose'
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

/**
 * Repairs what a rule can prove, and keeps the version with the fewest faults.
 * A write that leaves more faults than the kept version is put back, and the
 * agent is told why.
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
    const repairChangedTheText = repaired !== written
    if (repairChangedTheText) {
      await writeFile(filePath, repaired, 'utf8')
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

    versions.keep(filePath, repaired, leftover.length)
    return leftover.length === 0 ? undefined : buildFaultNote(filePath, leftover)
  })
}

/**
 * Checks a Markdown document after the agent writes it, and holds the faults a
 * script cannot repair until the turn ends.
 *
 * A note on the tool result never reaches the agent when the write came from
 * inside codemode, because that result is the return value of the nested call
 * and the transcript keeps only its name, its status and its arguments. The
 * note is therefore sent as a message at the end of the turn, which reaches the
 * agent whichever tool wrote the file.
 */
export function installPageCheck(pi: ExtensionAPI, profileRoot: string): void {
  const configPath = join(profileRoot, '.vale.ini')
  const versions = new KeptVersions()
  const pendingNotes: string[] = []
  const sentNotes = new Set<string>()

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
      if (note) {
        pendingNotes.push(note)
      }
      return undefined
    } catch {
      return undefined
    }
  })

  pi.on('turn_end', (event) => {
    // A note that was already sent is not sent again, so a fault the writer
    // has decided to leave does not trap the agent in the turn.
    const unsent = pendingNotes.splice(0).filter((note) => !sentNotes.has(note))
    if (unsent.length === 0) {
      return undefined
    }
    const content = unsent.join('\n\n')
    for (const note of unsent) {
      sentNotes.add(note)
    }
    const entry: CustomMessageEntryDraft = {
      type: 'custom_message',
      customType: 'page-check',
      content,
      display: false,
    }
    return { continue: true, entries: [...event.entries, entry] }
  })
}
