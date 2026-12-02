import { existsSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export class PiExtensionInstallError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PiExtensionInstallError'
  }
}

/**
 * The function that a Pi extension module exports. Pi calls whatever function
 * a module exports with the API of the session, and so does this loader.
 */
type ExtensionEntryPoint<Api> = (api: Api) => unknown

function describeFailure(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function readDefaultExport(imported: unknown): unknown {
  if (typeof imported !== 'object' || imported === null || !('default' in imported)) {
    return undefined
  }

  return imported.default
}

function isExtensionEntryPoint<Api>(value: unknown): value is ExtensionEntryPoint<Api> {
  return typeof value === 'function'
}

async function importExtensionModule(extensionPath: string): Promise<unknown> {
  try {
    return await import(pathToFileURL(extensionPath).href)
  } catch (error) {
    throw new PiExtensionInstallError(
      `the module at ${extensionPath} could not be imported: ${describeFailure(error)}`,
    )
  }
}

async function readExtensionEntryPoint<Api>(
  extensionPath: string,
): Promise<ExtensionEntryPoint<Api>> {
  if (!existsSync(extensionPath) || !statSync(extensionPath).isFile()) {
    throw new PiExtensionInstallError(`there is no Pi extension at ${extensionPath}`)
  }

  const entryPoint = readDefaultExport(await importExtensionModule(extensionPath))
  if (!isExtensionEntryPoint<Api>(entryPoint)) {
    throw new PiExtensionInstallError(
      `the module at ${extensionPath} does not default export an extension`,
    )
  }

  return entryPoint
}

/**
 * Installs the extension at `extensionPath` into the running session by
 * calling the function that the module exports with the API of that session.
 * The caller supplies that API, which is Pi's `ExtensionAPI` in a session.
 *
 * Pi loads an extension by itself only when its path is passed with
 * `--extension`. A session that installs an extension after start has to call
 * the module against the live API, because that is what adds its tools,
 * commands and handlers to the running session.
 *
 * A failure is thrown rather than swallowed, because a half installed
 * extension is worse than none: the session looks configured while every tool
 * and rule the extension provides is missing.
 */
export async function installPiExtension<Api extends object>(
  pi: Api,
  extensionPath: string,
): Promise<void> {
  const entryPoint = await readExtensionEntryPoint<Api>(extensionPath)
  try {
    await entryPoint(pi)
  } catch (error) {
    throw new PiExtensionInstallError(
      `the extension at ${extensionPath} failed to start: ${describeFailure(error)}`,
    )
  }
}
