export type KeptVersion = Readonly<{
  text: string
  faults: number
}>

/**
 * A write is refused when it leaves more faults than the version already
 * accepted, because a rewrite that adds faults is worse than the fault it was
 * asked to repair.
 */
export function shouldRestoreTheKeptVersion(
  kept: KeptVersion | undefined,
  faultsInTheNewText: number,
): boolean {
  return kept !== undefined && faultsInTheNewText > kept.faults
}

/** Remembers the best version of each document for the length of a session. */
export class KeptVersions {
  readonly #versions = new Map<string, KeptVersion>()

  read(filePath: string): KeptVersion | undefined {
    return this.#versions.get(filePath)
  }

  keep(filePath: string, text: string, faults: number): void {
    this.#versions.set(filePath, { text, faults })
  }
}
