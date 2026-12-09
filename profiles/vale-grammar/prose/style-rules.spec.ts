import { execFile } from 'node:child_process'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { readProseAlerts } from './run-vale'

const execFileAsync = promisify(execFile)
const configPath = fileURLToPath(new URL('../.vale.ini', import.meta.url))

/** Vale is a separate binary, so a machine without it reports no rule at all. */
async function valeIsInstalled(): Promise<boolean> {
  try {
    await execFileAsync('vale', ['--version'])
    return true
  } catch {
    return false
  }
}

/** The checks that report a line of prose, which is what a rule is. */
async function checksOn(prose: string): Promise<readonly string[]> {
  const folder = await mkdtemp(join(tmpdir(), 'vale-style-rules-'))
  const filePath = join(folder, 'page.md')
  await writeFile(filePath, `# A page\n\n${prose}\n`, 'utf8')
  const alerts = await readProseAlerts(configPath, filePath)
  return alerts.map((alert) => alert.check)
}

describe.skipIf(!(await valeIsInstalled()))('the style rules', () => {
  it('gives ", and" its own rule, so that one rule carries one fix', async () => {
    const checks = await checksOn('The rule bans one form, and the other 3 still pass.')

    expect(checks).toContain('Grammar.GrammarCommaAnd')
    expect(checks).not.toContain('Grammar.GrammarCommaJoin')
  })

  it('leaves ", with" to the shared comma rule', async () => {
    const checks = await checksOn('The job stops on the 3rd attempt, with a note in the log.')

    expect(checks).toContain('Grammar.GrammarCommaJoin')
    expect(checks).not.toContain('Grammar.GrammarCommaAnd')
  })

  it('reports the negative that sits on the noun phrase', async () => {
    expect(await checksOn('The rows that need no retry pass.')).toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
    expect(await checksOn('The rows that need any retry pass.')).not.toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
  })

  it('reports sees no as a negative that sits on the noun phrase', async () => {
    expect(await checksOn('The query sees no cache.')).toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
    expect(await checksOn('The reviewers see no reason.')).toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
    expect(await checksOn('The query sees none.')).not.toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
  })

  it('reports builds no and requires no, which a person writes with a contraction', async () => {
    expect(await checksOn('The job builds no artefacts.')).toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
    expect(await checksOn('The job requires no retry.')).toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
  })

  it('leaves the copula, the relative clause and the past tense alone', async () => {
    expect(await checksOn('There is no record, because the queue has no depth.')).not.toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
    expect(await checksOn("It won't touch the builds no team member wants.")).not.toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
    expect(await checksOn('The job built no artefacts.')).not.toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
  })

  it('reports writes no as a negative that sits on the noun phrase', async () => {
    expect(await checksOn('The job writes no log.')).toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
    expect(await checksOn("The job doesn't write any log.")).not.toContain(
      'Grammar.GrammarNegativeIncorporation',
    )
  })

  it('bans the word ask and asks, and lets the other forms of the verb through', async () => {
    expect(await checksOn('Ask for the file.')).toContain('Grammar.GrammarBannedWord')
    expect(await checksOn('The tool asks for the file.')).toContain('Grammar.GrammarBannedWord')
    expect(await checksOn('The tool asked for the file.')).not.toContain(
      'Grammar.GrammarBannedWord',
    )
    expect(await checksOn('Asking for the file costs a turn.')).not.toContain(
      'Grammar.GrammarBannedWord',
    )
  })

  it('reports because which, and leaves because whichever alone', async () => {
    expect(
      await checksOn('The branch differs because which one runs depends on the flag.'),
    ).toContain('Grammar.GrammarReplacedPhrase')
    expect(
      await checksOn('The branch differs because whichever one runs depends on the flag.'),
    ).not.toContain('Grammar.GrammarReplacedPhrase')
  })

  it('bans a sentence of 2 words, and lets a sentence of 3 through', async () => {
    expect(await checksOn('Fewer factories.')).toContain('Grammar.GrammarShortSentence')
    expect(await checksOn('Fewer factories run.')).not.toContain('Grammar.GrammarShortSentence')
  })

  it('reports a phrase the repair writes another way, without asking for a rewrite', async () => {
    const checks = await checksOn('The hot path is where it shows most.')

    expect(checks).toContain('Grammar.GrammarReplacedPhrase')
    expect(checks).not.toContain('Grammar.GrammarBannedPhrase')
  })

  it('writes the passive for a name and for a noun phrase that wrote the thing', async () => {
    expect(await checksOn('The report which Nick wrote is short.')).toContain(
      'Grammar.GrammarReplacedPhrase',
    )
    expect(await checksOn('The plan which the team wrote is long.')).toContain(
      'Grammar.GrammarReplacedPhrase',
    )
  })

  it('leaves a pronoun alone, because which I wrote is idiomatic', async () => {
    expect(await checksOn('The note which I wrote is lost.')).not.toContain(
      'Grammar.GrammarReplacedPhrase',
    )
  })

  it('leaves an agent that joins 2 people alone, so the passive never gets half a name', async () => {
    expect(await checksOn('The patch which Nick and I wrote merges.')).not.toContain(
      'Grammar.GrammarReplacedPhrase',
    )
  })

  it('reports a sentence that opens with Not, and leaves Rather than alone', async () => {
    expect(await checksOn('Not an empty queue, a full one.')).toContain('Grammar.GrammarRatherThan')
    expect(await checksOn('Rather than an empty queue, a full one.')).not.toContain(
      'Grammar.GrammarRatherThan',
    )
  })

  it('reports that is as the full form of a contraction', async () => {
    expect(await checksOn('That is the row that fails.')).toContain('Grammar.GrammarContraction')
    expect(await checksOn("That's the row that fails.")).not.toContain('Grammar.GrammarContraction')
  })

  it('bans the word bites and lets the other forms of the verb through', async () => {
    expect(await checksOn('The extra clause bites the reader.')).toContain(
      'Grammar.GrammarBannedWord',
    )
    expect(await checksOn('The extra clause can bite. A bitten clause.')).not.toContain(
      'Grammar.GrammarBannedWord',
    )
  })
})
