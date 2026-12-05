import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  describeMissingImpeccable,
  describeMissingSkill,
  IMPECCABLE_INSTALL_COMMAND,
  IMPECCABLE_SKILL_INSTALL_COMMAND,
  impeccableSkillFile,
  impeccableSkillIsInstalled,
  impeccableVersion,
} from './impeccable-installation'

function createPathWithImpeccable(script: string): string {
  const binaryDirectory = mkdtempSync(join(tmpdir(), 'ux-expert-bin-'))
  writeFileSync(join(binaryDirectory, 'impeccable'), script, { mode: 0o755 })
  return binaryDirectory
}

function versionFrom(pathDirectory: string): string | undefined {
  return impeccableVersion({
    workingDirectory: tmpdir(),
    environment: { PATH: pathDirectory },
  })
}

function createProject(): string {
  return mkdtempSync(join(tmpdir(), 'ux-expert-project-'))
}

describe('impeccable command', () => {
  it('reports the version the command prints', () => {
    const pathDirectory = createPathWithImpeccable('#!/bin/sh\necho 4.13.2\n')
    expect(versionFrom(pathDirectory)).toBe('4.13.2')
  })

  it('reports nothing when the command fails', () => {
    const pathDirectory = createPathWithImpeccable('#!/bin/sh\nexit 1\n')
    expect(versionFrom(pathDirectory)).toBeUndefined()
  })

  it('names the install command when the command is missing', () => {
    expect(describeMissingImpeccable()).toContain(IMPECCABLE_INSTALL_COMMAND)
  })
})

describe('impeccable skill file', () => {
  it('is read from .pi/skills/impeccable/SKILL.md', () => {
    const projectRoot = createProject()
    expect(impeccableSkillFile(projectRoot)).toBe(
      join(projectRoot, '.pi', 'skills', 'impeccable', 'SKILL.md'),
    )
  })

  it('is installed once that file exists', () => {
    const projectRoot = createProject()
    const skillDirectory = join(projectRoot, '.pi', 'skills', 'impeccable')
    mkdirSync(skillDirectory, { recursive: true })
    writeFileSync(join(skillDirectory, 'SKILL.md'), '# impeccable')
    expect(impeccableSkillIsInstalled(projectRoot)).toBe(true)
  })

  it('is missing when that file is absent', () => {
    expect(impeccableSkillIsInstalled(createProject())).toBe(false)
  })

  it('names the skill install command when the file is missing', () => {
    expect(describeMissingSkill()).toContain(IMPECCABLE_SKILL_INSTALL_COMMAND)
  })
})
