import { describe, expect, it } from 'vitest'
import {
  buildLongSectionNote,
  findLongSections,
  LongSectionComplaints,
  longSectionAlerts,
  paragraphsAllowedPerSection,
} from './section-length'

/** A page whose only heading is the one passed, with a paragraph per entry. */
function pageWith(heading: string, paragraphs: readonly string[]): string {
  return [heading, '', ...paragraphs.flatMap((paragraph) => [paragraph, ''])].join('\n')
}

const oneParagraph = 'The check counts the paragraphs under a heading.'

describe('finding a section that runs past the paragraphs a section allows', () => {
  it('passes a section with exactly the paragraphs the rule allows', () => {
    const page = pageWith(
      '# A page',
      Array.from({ length: paragraphsAllowedPerSection }, (): string => oneParagraph),
    )

    expect(findLongSections(page)).toStrictEqual([])
  })

  it('reports the heading of a section with one paragraph too many', () => {
    const page = pageWith(
      '# A page',
      Array.from({ length: paragraphsAllowedPerSection + 1 }, (): string => oneParagraph),
    )

    expect(findLongSections(page)).toStrictEqual([{ line: 1, heading: 'A page', paragraphs: 5 }])
  })

  it('counts a paragraph that runs over several lines once', () => {
    const page = pageWith('# A page', [
      'The check counts the line after a full stop.\nThen it counts the rest of the paragraph.',
      ...Array.from({ length: 3 }, (): string => oneParagraph),
    ])

    expect(findLongSections(page)).toStrictEqual([])
  })

  it('leaves a list, a table, a quote and a code block out of the count', () => {
    const page = [
      '# A page',
      '',
      oneParagraph,
      '',
      '- a list item',
      '- another list item',
      '',
      '| a | b |',
      '| - | - |',
      '',
      '> a quote of what somebody said',
      '',
      '```',
      'a line of code',
      'another line of code',
      '```',
      '',
      ...Array.from({ length: 3 }, (): string => `${oneParagraph}\n`),
    ].join('\n')

    expect(findLongSections(page)).toStrictEqual([])
  })

  it('passes a long section that was split into subsections', () => {
    const page = [
      '# A page',
      '',
      ...Array.from({ length: paragraphsAllowedPerSection }, (): string => `${oneParagraph}\n`),
      '## The first part',
      '',
      ...Array.from({ length: paragraphsAllowedPerSection }, (): string => `${oneParagraph}\n`),
    ].join('\n')

    expect(findLongSections(page)).toStrictEqual([])
  })

  it('reports only the subsection that runs long', () => {
    const page = [
      '# A page',
      '',
      oneParagraph,
      '',
      '## The first part',
      '',
      ...Array.from({ length: paragraphsAllowedPerSection + 1 }, (): string => `${oneParagraph}\n`),
    ].join('\n')

    expect(findLongSections(page)).toStrictEqual([
      { line: 5, heading: 'The first part', paragraphs: 5 },
    ])
  })
})

describe('telling the agent about a section that runs long', () => {
  it('reports the fault against the heading, under the rule that owns it', () => {
    const page = pageWith(
      '# A page',
      Array.from({ length: paragraphsAllowedPerSection + 1 }, (): string => oneParagraph),
    )

    expect(longSectionAlerts(page)).toStrictEqual([
      {
        check: 'Grammar.GrammarSectionLength',
        line: 1,
        message:
          'This section contains 5 paragraphs and no subheading. Split it into subsections, each one under a heading.',
      },
    ])
  })

  it('names each section in the note back to the agent', () => {
    const note = buildLongSectionNote([
      { line: 3, heading: 'Why the reader stops', paragraphs: 6 },
      { line: 20, heading: 'What we do about it', paragraphs: 7 },
    ])

    expect(note).toContain(
      'The reply contains 2 sections with more than 4 paragraphs under one heading.',
    )
    expect(note).toContain('- line 3, "Why the reader stops": 6 paragraphs')
    expect(note).toContain('- line 20, "What we do about it": 7 paragraphs')
  })
})

describe('sending a reply back for a long section', () => {
  const longReply = pageWith(
    '# What I have done',
    Array.from({ length: paragraphsAllowedPerSection + 1 }, (): string => oneParagraph),
  )
  const shortReply = pageWith('# What I have done', [oneParagraph])

  it('lets a reply that passes through', () => {
    expect(new LongSectionComplaints().noteFor(shortReply)).toBeUndefined()
  })

  it('sends back the reply that runs long', () => {
    expect(new LongSectionComplaints().noteFor(longReply)).toContain('more than 4 paragraphs')
  })

  it('does not complain about the same reply twice', () => {
    const complaints = new LongSectionComplaints()

    complaints.noteFor(longReply)

    expect(complaints.noteFor(longReply)).toBeUndefined()
  })

  it('stops complaining once it has used up its complaints', () => {
    const complaints = new LongSectionComplaints(1)

    complaints.noteFor(longReply)

    expect(complaints.noteFor(pageWith('# What I have done', [longReply]))).toBeUndefined()
  })

  it('complains about a rewritten reply that still runs long', () => {
    const complaints = new LongSectionComplaints()

    complaints.noteFor(longReply)

    expect(complaints.noteFor(`${longReply}\n`)).toBeDefined()
  })
})
