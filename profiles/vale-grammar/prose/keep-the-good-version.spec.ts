import { describe, expect, it } from 'vitest'
import { KeptVersions, shouldRestoreTheKeptVersion } from './keep-the-good-version'

describe('keeping the good version', () => {
  it('keeps a write that adds no fault', () => {
    expect(shouldRestoreTheKeptVersion({ text: 'a', faults: 3 }, 3)).toBe(false)
    expect(shouldRestoreTheKeptVersion({ text: 'a', faults: 3 }, 1)).toBe(false)
  })

  it('refuses a write that adds a fault', () => {
    expect(shouldRestoreTheKeptVersion({ text: 'a', faults: 3 }, 4)).toBe(true)
  })

  it('accepts the first write of a document', () => {
    expect(shouldRestoreTheKeptVersion(undefined, 9)).toBe(false)
  })

  it('remembers a version for each document', () => {
    const versions = new KeptVersions()
    versions.keep('/pad/a.md', 'a', 1)
    versions.keep('/pad/b.md', 'b', 2)

    expect(versions.read('/pad/a.md')).toStrictEqual({ text: 'a', faults: 1 })
    expect(versions.read('/pad/b.md')).toStrictEqual({ text: 'b', faults: 2 })
    expect(versions.read('/pad/c.md')).toBeUndefined()
  })
})
