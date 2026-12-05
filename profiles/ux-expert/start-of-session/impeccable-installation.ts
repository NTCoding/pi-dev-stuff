import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

/** Puts the impeccable command on the machine. */
export const IMPECCABLE_INSTALL_COMMAND = 'npm install -g impeccable'

/** Installs the playbooks this profile works from into the project. */
export const IMPECCABLE_SKILL_INSTALL_COMMAND =
  'npx impeccable install --providers=pi --scope=project'

const versionArgument = '--version'
const versionProbeTimeoutMilliseconds = 5000
const envCommand = '/usr/bin/env'

/**
 * The version impeccable reports, or undefined when the command is not there.
 * One command answers the question, because guessing at install paths sent the
 * agent hunting through the filesystem for something that was never there.
 */
export function impeccableVersion(
  request: Readonly<{ workingDirectory: string; environment: NodeJS.ProcessEnv }>,
): string | undefined {
  const result = spawnSync(envCommand, ['impeccable', versionArgument], {
    cwd: request.workingDirectory,
    encoding: 'utf8',
    timeout: versionProbeTimeoutMilliseconds,
    env: request.environment,
  })
  if (result.error !== undefined || result.status !== 0) {
    return undefined
  }

  const version = result.stdout.trim()
  return version.length > 0 ? version : undefined
}

/** The one location the skill file is read from. */
export function impeccableSkillFile(workingDirectory: string): string {
  return join(workingDirectory, '.pi', 'skills', 'impeccable', 'SKILL.md')
}

export function impeccableSkillIsInstalled(workingDirectory: string): boolean {
  return existsSync(impeccableSkillFile(workingDirectory))
}

export function describeMissingImpeccable(): string {
  return `impeccable is not installed, run ${IMPECCABLE_INSTALL_COMMAND}`
}

export function describeMissingSkill(): string {
  return `the impeccable skill is not installed in this project, run ${IMPECCABLE_SKILL_INSTALL_COMMAND}`
}
