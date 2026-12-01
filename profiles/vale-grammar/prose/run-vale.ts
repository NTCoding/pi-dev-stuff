import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { ProseAlert } from './repair-prose'

const execFileAsync = promisify(execFile)

function readProperty(value: unknown, property: string): unknown {
  if (typeof value !== 'object' || value === null) {
    return undefined
  }
  return Object.entries(value).find(([key]) => key === property)?.[1]
}

function readAlert(value: unknown): ProseAlert | undefined {
  const check = readProperty(value, 'Check')
  const line = readProperty(value, 'Line')
  if (typeof check !== 'string' || typeof line !== 'number') {
    return undefined
  }
  const message = readProperty(value, 'Message')
  const match = readProperty(value, 'Match')
  return {
    check,
    line,
    ...(typeof message === 'string' ? { message } : {}),
    ...(typeof match === 'string' ? { match } : {}),
  }
}

function parseAlerts(stdout: string): readonly ProseAlert[] {
  if (stdout.trim().length === 0) {
    return []
  }
  const parsed: unknown = JSON.parse(stdout)
  if (typeof parsed !== 'object' || parsed === null) {
    return []
  }
  const alerts: ProseAlert[] = []
  for (const reported of Object.values(parsed)) {
    if (!Array.isArray(reported)) {
      continue
    }
    for (const item of reported) {
      const alert = readAlert(item)
      if (alert) {
        alerts.push(alert)
      }
    }
  }
  return alerts
}

/**
 * Reads the faults Vale reports for a file. Vale exits with status 1 when it
 * finds a fault, so the report arrives with the error rather than with the
 * result. A missing Vale binary reports no faults and leaves the page alone.
 */
export async function readProseAlerts(
  configPath: string,
  filePath: string,
): Promise<readonly ProseAlert[]> {
  try {
    const { stdout } = await execFileAsync(
      'vale',
      ['--config', configPath, '--output=JSON', filePath],
      { maxBuffer: 8 * 1024 * 1024 },
    )
    return parseAlerts(stdout)
  } catch (error: unknown) {
    const stdout = readProperty(error, 'stdout')
    return typeof stdout === 'string' ? parseAlerts(stdout) : []
  }
}
