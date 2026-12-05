import type { ExtensionAPI, SessionStartEvent } from '@earendil-works/pi-coding-agent'
import {
  describeMissingImpeccable,
  describeMissingSkill,
  impeccableSkillIsInstalled,
  impeccableVersion,
} from './impeccable-installation'
import { waysIntoTheWork } from './ways-into-the-work'

const reasonsThatOfferTheMenu: ReadonlySet<SessionStartEvent['reason']> = new Set([
  'startup',
  'new',
])

/** Reloading re-registers the extension, so it must not offer the menu again. */
const reasonsThatSayNothing: ReadonlySet<SessionStartEvent['reason']> = new Set(['reload'])

/** Talking, reading and running impeccable. Design tools arrive once the skill is loaded. */
const toolsBeforeTheSkill: readonly string[] = ['read', 'grep', 'find', 'ls', 'bash']
const designTools: readonly string[] = ['write', 'edit']
const noTools: string[] = []

const question = 'What would you like to do?'

function loadsTheImpeccableSkill(input: Readonly<{ command?: unknown; path?: unknown }>): boolean {
  const values = [input.command, input.path].filter(
    (value): value is string => typeof value === 'string',
  )
  return values.some((value) => value.includes('impeccable'))
}

/**
 * Opens a session for impeccable work. The command and the skill file both have
 * to be there, because the profile designs through them and cannot design
 * without them. A session that has neither loses every tool, and a session that
 * has both keeps its design tools until the skill has been loaded.
 */
export function offerTheWaysIntoTheWork(pi: ExtensionAPI): void {
  const opening = { skillHasLoaded: false }

  const allowDesignTools = (): void => {
    if (opening.skillHasLoaded) {
      return
    }
    opening.skillHasLoaded = true
    pi.setActiveTools([...toolsBeforeTheSkill, ...designTools])
  }

  pi.on('tool_call', (event) => {
    const carriesTheSkill = event.toolName === 'bash' || event.toolName === 'read'
    if (!carriesTheSkill || !loadsTheImpeccableSkill(event.input)) {
      return
    }
    allowDesignTools()
  })

  pi.on('session_start', async (event, context) => {
    if (reasonsThatSayNothing.has(event.reason) || !context.hasUI) {
      return
    }

    const version = impeccableVersion({
      workingDirectory: context.cwd,
      environment: process.env,
    })
    const skillIsInstalled = impeccableSkillIsInstalled(context.cwd)
    const missingReport =
      version === undefined ? describeMissingImpeccable() : describeMissingSkill()
    if (version === undefined || !skillIsInstalled) {
      pi.setActiveTools(noTools)
      context.ui.notify(missingReport, 'warning')
      return
    }

    opening.skillHasLoaded = false
    pi.setActiveTools([...toolsBeforeTheSkill])

    if (!reasonsThatOfferTheMenu.has(event.reason)) {
      return
    }

    const chosenLabel = await context.ui.select(
      question,
      waysIntoTheWork.map((way) => way.label),
    )
    const chosen = waysIntoTheWork.find((way) => way.label === chosenLabel)
    if (chosen === undefined) {
      return
    }

    pi.sendUserMessage(chosen.request, { deliverAs: 'followUp' })
  })
}
