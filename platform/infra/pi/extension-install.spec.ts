import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { installPiExtension, PiExtensionInstallError } from './extension-install'

function createSandbox(): string {
  return mkdtempSync(join(tmpdir(), 'pi-extension-install-'))
}

function writeExtension(sandbox: string, fileName: string, source: string): string {
  const extensionPath = join(sandbox, fileName)
  writeFileSync(extensionPath, source, 'utf8')
  return extensionPath
}

/** An extension that writes what it was handed, the way a Pi extension runs. */
function writeRecordingExtension(sandbox: string, receiptPath: string): string {
  return writeExtension(
    sandbox,
    'recording-extension.mjs',
    `import { appendFileSync } from 'node:fs'

export default function (pi) {
  appendFileSync(${JSON.stringify(receiptPath)}, \`\${typeof pi.on}\n\`)
}
`,
  )
}

describe('installing a Pi extension into a running session', () => {
  it('runs the exported extension against the API of the session', async () => {
    const sandbox = createSandbox()
    try {
      const receiptPath = join(sandbox, 'receipt.txt')
      const extensionPath = writeRecordingExtension(sandbox, receiptPath)

      await installPiExtension({ on: () => undefined }, extensionPath)

      expect(readFileSync(receiptPath, 'utf8').trim()).toBe('function')
    } finally {
      rmSync(sandbox, { recursive: true, force: true })
    }
  })

  it('reports an extension file that is not there', async () => {
    const sandbox = createSandbox()
    try {
      await expect(installPiExtension({}, join(sandbox, 'absent.mjs'))).rejects.toThrow(
        'there is no Pi extension at',
      )
    } finally {
      rmSync(sandbox, { recursive: true, force: true })
    }
  })

  it('reports a module that does not export an extension', async () => {
    const sandbox = createSandbox()
    try {
      const extensionPath = writeExtension(
        sandbox,
        'not-an-extension.mjs',
        'export const other = 1\n',
      )

      await expect(installPiExtension({}, extensionPath)).rejects.toThrow(
        'does not default export an extension',
      )
    } finally {
      rmSync(sandbox, { recursive: true, force: true })
    }
  })

  it('reports a module that cannot be imported', async () => {
    const sandbox = createSandbox()
    try {
      const extensionPath = writeExtension(sandbox, 'broken-extension.mjs', 'export default {{{\n')

      await expect(installPiExtension({}, extensionPath)).rejects.toThrow('could not be imported')
    } finally {
      rmSync(sandbox, { recursive: true, force: true })
    }
  })

  it('reports an extension that throws while it starts', async () => {
    const sandbox = createSandbox()
    try {
      const extensionPath = writeExtension(
        sandbox,
        'throwing-extension.mjs',
        `export default function () {
  throw new Error('no access to the model')
}
`,
      )

      await expect(installPiExtension({}, extensionPath)).rejects.toThrow(PiExtensionInstallError)
      await expect(installPiExtension({}, extensionPath)).rejects.toThrow(
        'failed to start: no access to the model',
      )
    } finally {
      rmSync(sandbox, { recursive: true, force: true })
    }
  })
})
