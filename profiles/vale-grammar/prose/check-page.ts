import { readFile, writeFile } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { withFileMutationQueue, type ExtensionAPI } from '@earendil-works/pi-coding-agent'
import { buildFaultNote } from './fault-note'
import { KeptVersions, shouldRestoreTheKeptVersion } from './keep-the-good-version'
import { repairProse } from './repair-prose'
import { readProseAlerts } from './run-vale'

const toolsThatWriteAFile: ReadonlySet<string> = new Set(['write', 'edit'])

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
    const alerts = await readProseAlerts(configPath, filePath)
    const repaired = repairProse(written, alerts)
    const repairChangedTheText = repaired !== written
    if (repairChangedTheText) {
      await writeFile(filePath, repaired, 'utf8')
    }
    // A repair edits the line that a rule reported, so the report is not proof
    // that the rule passes now. The repaired document is read again, because a
    // fault the repair did not fix has to reach the agent.
    const leftover = repairChangedTheText ? await readProseAlerts(configPath, filePath) : alerts
    const kept = versions.read(filePath)

    if (kept && shouldRestoreTheKeptVersion(kept, leftover.length)) {
      await writeFile(filePath, kept.text, 'utf8')
      const keptAlerts = await readProseAlerts(configPath, filePath)
      return keptAlerts.length === 0 ? undefined : buildFaultNote(filePath, keptAlerts, true)
    }

    versions.keep(filePath, repaired, leftover.length)
    return leftover.length === 0 ? undefined : buildFaultNote(filePath, leftover)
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
