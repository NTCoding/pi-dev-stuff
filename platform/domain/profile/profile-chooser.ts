import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type {
  CustomEntry,
  ExtensionAPI,
  ExtensionContext,
  ExtensionFactory,
  SessionEntry,
} from '@earendil-works/pi-coding-agent'
import { parseProfileCatalog, type ProfileCatalogEntry } from '../../domain/profile/profile-catalog'
import { buildProfileSystemPrompt } from '../../domain/profile/profile-system-prompt'
import { installPiExtension } from '../../infra/pi/extension-install'
import { ProfileChooserError } from './profile-chooser-errors'
import { buildSkillsPrompt, readProfileSystemPrompt } from './profile-runtime'

const profileChoiceEntryType = 'pi-dev-stuff-profile-choice'

/**
 * Loads the catalog the same way the launcher does, in a child process via
 * tsx. Importing profile modules from inside Pi's extension runtime is not
 * reliable, so the validated catalog is produced outside and passed as JSON.
 */
async function loadProfileCatalogViaExec(
  pi: ExtensionAPI,
  repositoryRoot: string,
  profilesDirectory: string,
): Promise<readonly ProfileCatalogEntry[]> {
  const catalogScript = join(repositoryRoot, 'platform', 'infra', 'cli', 'profile-catalog-json.ts')
  const tsxExecutable = join(repositoryRoot, 'node_modules', '.bin', 'tsx')
  const result = await pi.exec(tsxExecutable, [catalogScript, profilesDirectory])
  if (result.code !== 0) {
    throw new ProfileChooserError(
      `Unable to load the profile catalog. If dependencies are missing, run "pnpm install" in ${repositoryRoot}. ${result.stderr}`,
    )
  }

  return parseProfileCatalog(result.stdout)
}

export function findRememberedProfileName(entries: readonly SessionEntry[]): string | undefined {
  const chosenNames = entries
    .filter((entry): entry is CustomEntry => entry.type === 'custom')
    .filter((entry) => entry.customType === profileChoiceEntryType)
    .map((entry) => entry.data)
    .filter((data): data is { name: unknown } => typeof data === 'object' && data !== null)
    .map((data) => data.name)
    .filter((name): name is string => typeof name === 'string')
  return chosenNames.at(-1)
}

export function findRememberedProfile(
  catalog: readonly ProfileCatalogEntry[],
  entries: readonly SessionEntry[],
): ProfileCatalogEntry | undefined {
  const rememberedName = findRememberedProfileName(entries)
  return catalog.find((catalogEntry) => catalogEntry.profile.name === rememberedName)
}

export function describeProfile(catalogEntry: ProfileCatalogEntry): string {
  return `${catalogEntry.profile.name} — ${catalogEntry.profile.description}`
}

export function findProfileByLabel(
  catalog: readonly ProfileCatalogEntry[],
  label: string,
): ProfileCatalogEntry | undefined {
  return catalog.find((catalogEntry) => describeProfile(catalogEntry) === label)
}

export function requireInteractiveUi(hasUi: boolean): void {
  if (hasUi !== true) {
    const message =
      'No UI is available to choose a profile. Start Pi interactively or over RPC. ' +
      'Continuing without a profile.'
    // Pi 1.3 print mode swallows extension errors from before_agent_start,
    // so log the failure loudly before throwing it.
    console.error(`[profile-chooser] ${message}`)
    throw new ProfileChooserError(message)
  }
}

type ProfileSelection = Readonly<{
  ui: ExtensionContext['ui']
  hasUI: boolean
}>

async function selectProfile(
  selection: ProfileSelection,
  catalog: readonly ProfileCatalogEntry[],
): Promise<ProfileCatalogEntry | undefined> {
  requireInteractiveUi(selection.hasUI)
  const labels = catalog.map(describeProfile)
  const selected = await selection.ui.select('Choose a profile:', labels)
  if (selected === undefined) {
    return undefined
  }

  const selectedEntry = findProfileByLabel(catalog, selected)
  if (!selectedEntry) {
    throw new ProfileChooserError(`Unknown profile selection "${selected}"`)
  }

  return selectedEntry
}

/**
 * Applies a profile by installing the extension that the profile ships, which
 * installs the profile runtime itself: the system prompt, the global prompts,
 * the footer, and every tool and handler the profile adds. Installing the
 * runtime here instead would leave the profile half applied, with its voice in
 * place and none of its enforcement.
 *
 * The extension is installed before the defaults, so a profile that fails to
 * load leaves the session as it was.
 */
async function applyProfile(
  pi: ExtensionAPI,
  catalogEntry: ProfileCatalogEntry,
  thinkingLevelIsOwnedByUser: boolean,
): Promise<void> {
  await installPiExtension(pi, join(catalogEntry.profileRoot, 'extensions', 'profile.ts'))
  const defaults = catalogEntry.profile.defaults
  // The model and, over RPC, the thinking level belong to the user and the
  // host: RPC hosts always set a thinking level before the first turn, and
  // Air users pick one before chatting. Terminal users get both from the
  // launcher. Profiles only carry a thinking level and tools here.
  if (defaults?.thinkingLevel && thinkingLevelIsOwnedByUser !== true) {
    pi.setThinkingLevel(defaults.thinkingLevel)
  }

  if (defaults?.tools) {
    pi.setActiveTools([...defaults.tools])
  }
}

export type ProfileChooserOptions = Readonly<{
  profilesDirectory: string
  repositoryRoot: string
}>

export function defineProfileChooser(options: ProfileChooserOptions): ExtensionFactory {
  return (pi: ExtensionAPI): void => {
    if (process.env['PI_DEV_STUFF_LAUNCHER'] === '1') {
      // The launcher already applies the chosen profile; asking again would
      // double-prompt every launcher session.
      return
    }

    const installed: {
      profileName: string | undefined
      failure: ProfileChooserError | undefined
    } = { profileName: undefined, failure: undefined }

    // A profile is never half applied. Once its extensions fail to load, every
    // turn fails until one loads, because a session that runs without them
    // silently drops the tools and the rules that the profile promises.
    pi.on('before_agent_start', () => {
      if (installed.failure) {
        throw installed.failure
      }
      return undefined
    })

    const recordProfileFailure = (reason: string): ProfileChooserError => {
      installed.failure = new ProfileChooserError(reason)
      console.error(`[profile-chooser] ${installed.failure.message}`)
      return installed.failure
    }

    const readCatalog = async (): Promise<readonly ProfileCatalogEntry[]> => {
      try {
        return await loadProfileCatalogViaExec(
          pi,
          options.repositoryRoot,
          options.profilesDirectory,
        )
      } catch (error: unknown) {
        const reason = error instanceof Error ? error.message : String(error)
        throw recordProfileFailure(
          `No profile could be applied, because the profile catalog did not load. ${reason}`,
        )
      }
    }

    const applyChosenProfile = async (
      context: ExtensionContext,
      catalogEntry: ProfileCatalogEntry,
      recordChoice: boolean,
    ): Promise<void> => {
      if (installed.profileName === catalogEntry.profile.name) {
        return
      }

      try {
        await applyProfile(pi, catalogEntry, context.mode === 'rpc')
      } catch (error: unknown) {
        const reason = error instanceof Error ? error.message : String(error)
        throw recordProfileFailure(
          `The profile "${catalogEntry.profile.name}" was not applied, because its extensions did not load. ${reason}`,
        )
      }

      installed.failure = undefined
      if (recordChoice) {
        pi.appendEntry(profileChoiceEntryType, { name: catalogEntry.profile.name })
      }
      installed.profileName = catalogEntry.profile.name
      if (context.mode === 'rpc' && context.hasUI) {
        context.ui.setWidget('profile', [`profile: ${catalogEntry.profile.name}`])
      }
    }

    // TUI can render dialogs during startup binding, so ask immediately.
    // RPC hosts cannot: Pi attaches its stdin reader only after binding
    // extensions, so a startup dialog would deadlock. There the chooser
    // asks at the first agent turn, when the host can answer.
    pi.on('session_start', async (_event, context) => {
      const catalog = await readCatalog()
      const rememberedEntry = findRememberedProfile(catalog, context.sessionManager.getEntries())
      if (rememberedEntry) {
        await applyChosenProfile(context, rememberedEntry, false)
        return
      }

      if (context.mode === 'tui') {
        const selected = await selectProfile(context, catalog)
        if (selected) {
          await applyChosenProfile(context, selected, true)
        }
      }
    })

    // RPC path: ask at the first agent turn, when the host can answer.
    pi.on('before_agent_start', async (event, context) => {
      if (context.mode !== 'tui' && context.mode !== 'rpc') {
        // JSON and print modes have no way to answer; fail loudly.
        requireInteractiveUi(false)
        return undefined
      }

      if (installed.profileName !== undefined || context.mode !== 'rpc') {
        return undefined
      }

      const catalog = await readCatalog()
      const rememberedEntry = findRememberedProfile(catalog, context.sessionManager.getEntries())
      const selected = rememberedEntry ?? (await selectProfile(context, catalog))
      if (!selected) {
        return undefined
      }

      await applyChosenProfile(context, selected, rememberedEntry === undefined)
      return {
        systemPrompt: buildProfileSystemPrompt({
          profilePrompt: readProfileSystemPrompt(selected.profileRoot),
          cwd: event.systemPromptOptions.cwd,
          appendSystemPrompt: event.systemPromptOptions.appendSystemPrompt,
          contextFiles: event.systemPromptOptions.contextFiles,
          skillsPrompt: buildSkillsPrompt(event.systemPromptOptions),
        }),
      }
    })

    pi.registerCommand('profile', {
      description: 'Switch the active profile for this session',
      handler: async (_arguments, context) => {
        const catalog = await readCatalog()
        const selected = await selectProfile(context, catalog)
        if (!selected) {
          return
        }

        const switching = installed.profileName !== selected.profile.name
        await applyChosenProfile(context, selected, true)
        if (switching) {
          context.ui.notify(
            `Profile switched to "${selected.profile.name}". The new profile applies from the next message.`,
            'info',
          )
        }
      },
    })
  }
}

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

export default defineProfileChooser({
  profilesDirectory: resolve(repositoryRoot, 'profiles'),
  repositoryRoot,
})
