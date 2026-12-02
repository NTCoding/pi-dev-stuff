import type { ProseAlert } from './repair-prose'

export type LongSection = Readonly<{
  /** The line the heading sits on, counting from 1. */
  line: number
  /** The heading's own words, without the # marks. */
  heading: string
  /** How many paragraphs sit between that heading and the next one. */
  paragraphs: number
}>

/**
 * The writing rules ask for a subheading once a section runs past 4
 * paragraphs, because a wall of prose is where the reader stops reading.
 */
export const paragraphsAllowedPerSection = 4

type SectionSoFar = Readonly<{
  sections: readonly LongSection[]
  heading: Readonly<{ line: number; heading: string }> | undefined
  paragraphs: number
  paragraphOpen: boolean
  inFence: boolean
}>

const headingPattern = /^#{1,6}\s+(?<heading>\S.*)$/
const fencePattern = /^\s*(?:```|~~~)/
const listItemPattern = /^\s*(?:[-*+]|\d+[.)])\s/
const tableRowPattern = /^\s*\|/
const quotePattern = /^\s*>/

const nothingReadYet: SectionSoFar = {
  sections: [],
  heading: undefined,
  paragraphs: 0,
  paragraphOpen: false,
  inFence: false,
}

/**
 * A paragraph starts at the left margin. An indented line continues the block
 * above it, so it isn't a paragraph of its own. A list, a table, a quote and a
 * code block are already broken up for the reader, so none of them counts.
 */
function startsAParagraph(line: string): boolean {
  if (line.trim().length === 0 || /^\s/.test(line)) {
    return false
  }
  return !listItemPattern.test(line) && !tableRowPattern.test(line) && !quotePattern.test(line)
}

function closeTheSection(read: SectionSoFar): SectionSoFar {
  const heading = read.heading
  if (heading === undefined || read.paragraphs <= paragraphsAllowedPerSection) {
    return read
  }
  return {
    ...read,
    sections: [...read.sections, { ...heading, paragraphs: read.paragraphs }],
  }
}

function openTheSection(
  read: SectionSoFar,
  words: string | undefined,
  index: number,
): SectionSoFar {
  if (words === undefined) {
    return read
  }
  return {
    ...read,
    heading: { line: index + 1, heading: words },
    paragraphs: 0,
    paragraphOpen: false,
  }
}

function countTheParagraph(read: SectionSoFar): SectionSoFar {
  return {
    ...read,
    paragraphs: read.paragraphOpen ? read.paragraphs : read.paragraphs + 1,
    paragraphOpen: true,
  }
}

function readTheLine(read: SectionSoFar, line: string, index: number): SectionSoFar {
  if (fencePattern.test(line)) {
    return { ...read, inFence: !read.inFence, paragraphOpen: false }
  }
  if (read.inFence) {
    return read
  }
  const found = headingPattern.exec(line)
  if (found !== null) {
    return openTheSection(closeTheSection(read), found.groups?.['heading'], index)
  }
  if (startsAParagraph(line)) {
    return countTheParagraph(read)
  }
  return { ...read, paragraphOpen: false }
}

/**
 * The sections of a Markdown document that carry more paragraphs than the
 * writing rules allow, keyed by the heading that starts them. A section ends at
 * the next heading of any level, so a section that was split into subsections
 * passes even when the whole of it is long.
 */
export function findLongSections(markdown: string): readonly LongSection[] {
  const read = markdown.split('\n').reduce(readTheLine, nothingReadYet)
  return closeTheSection(read).sections
}

/** The faults a long section adds to the note about a document. */
export function longSectionAlerts(markdown: string): readonly ProseAlert[] {
  return findLongSections(markdown).map((section) => ({
    check: 'Grammar.GrammarSectionLength',
    line: section.line,
    message: `This section contains ${section.paragraphs} paragraphs and no subheading. Split it into subsections, each one under a heading.`,
  }))
}

/** What the agent is told after a reply with a section that runs long. */
export function buildLongSectionNote(sections: readonly LongSection[]): string {
  const subject = sections.length === 1 ? 'a section' : `${sections.length} sections`
  const faults = sections.map(
    (section) => `- line ${section.line}, "${section.heading}": ${section.paragraphs} paragraphs`,
  )
  return [
    `The reply contains ${subject} with more than ${paragraphsAllowedPerSection} paragraphs under one heading.`,
    '',
    'Rewrite the reply so that each of those sections becomes subsections, each one under a heading. Keep every fact. Keep every paragraph under 5 sentences too.',
    '',
    ...faults,
  ].join('\n')
}

/**
 * Complains about a reply once, and at most a few times in a session, so that a
 * reply which cannot be split is not sent back over and over.
 */
export class LongSectionComplaints {
  readonly #texts = new Set<string>()
  readonly #limit: number
  #complaints = 0

  constructor(limit = 2) {
    this.#limit = limit
  }

  /** The note to send back to the agent, or undefined when the reply passes. */
  noteFor(reply: string): string | undefined {
    const sections = findLongSections(reply)
    if (sections.length === 0 || this.#complaints >= this.#limit || this.#texts.has(reply)) {
      return undefined
    }
    this.#texts.add(reply)
    this.#complaints += 1
    return buildLongSectionNote(sections)
  }
}
