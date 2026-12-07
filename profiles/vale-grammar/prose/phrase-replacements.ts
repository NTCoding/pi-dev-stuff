export type PhraseReplacement = Readonly<{
  phrase: string
  replacement: string
}>

/**
 * The words that a script can choose on its own, because only one word fits.
 * A rule reports the phrase and the replacement keeps the meaning of the
 * sentence, so the writer never has to read about it.
 */
export const phraseReplacements: readonly PhraseReplacement[] = [
  { phrase: 'is where it shows most', replacement: "is where it's most noticeable" },
  { phrase: 'one line each', replacement: 'each on one line' },
  { phrase: 'because which', replacement: 'because whichever' },
  { phrase: 'that is', replacement: "that's" },
  { phrase: 'need no', replacement: "don't need any" },
  { phrase: 'needs no', replacement: "doesn't need any" },
  { phrase: 'see no', replacement: "don't see any" },
  { phrase: 'sees no', replacement: "doesn't see any" },
  { phrase: 'write no', replacement: "don't write any" },
  { phrase: 'writes no', replacement: "doesn't write any" },
  { phrase: 'misfits', replacement: "doesn't fit" },
  { phrase: 'wants', replacement: 'requires' },
  { phrase: 'wrong', replacement: 'incorrect' },
  { phrase: 'cannot', replacement: "can't" },
  { phrase: 'can not', replacement: "can't" },
  { phrase: 'could not', replacement: "couldn't" },
  { phrase: 'did not', replacement: "didn't" },
  { phrase: 'do not', replacement: "don't" },
  { phrase: 'does not', replacement: "doesn't" },
  { phrase: 'had not', replacement: "hadn't" },
  { phrase: 'has not', replacement: "hasn't" },
  { phrase: 'have not', replacement: "haven't" },
  { phrase: 'is not', replacement: "isn't" },
  { phrase: 'should not', replacement: "shouldn't" },
  { phrase: 'was not', replacement: "wasn't" },
  { phrase: 'were not', replacement: "weren't" },
  { phrase: 'will not', replacement: "won't" },
  { phrase: 'would not', replacement: "wouldn't" },
]

/** Keeps the capital letter of a word that opens a sentence. */
export function matchCase(replacement: string, original: string): string {
  const first = original.charAt(0)
  const isCapital =
    first.length > 0 && first === first.toUpperCase() && first !== first.toLowerCase()
  return isCapital ? replacement.charAt(0).toUpperCase() + replacement.slice(1) : replacement
}

function escapeForRegExp(phrase: string): string {
  return phrase.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const wordCharacter = /[\p{L}\p{N}_]/u

/**
 * A phrase stands on its own, so "sees no" leaves the start of "sees none"
 * alone. A mark that isn't a letter has no word edge, so it gets no boundary.
 */
function patternForThePhrase(phrase: string): string {
  const opens = wordCharacter.test(phrase.charAt(0)) ? '\\b' : ''
  const closes = wordCharacter.test(phrase.charAt(phrase.length - 1)) ? '\\b' : ''
  return `${opens}${escapeForRegExp(phrase)}${closes}`
}

/**
 * Replaces every phrase that a rule reported, whatever case the page spells it
 * in, so a replacement never starts a sentence in lower case.
 */
export function replaceThePhrasesOnTheLine(
  line: string,
  replacements: readonly PhraseReplacement[],
): string {
  return replacements.reduce(
    (current, { phrase, replacement }) =>
      current.replaceAll(new RegExp(patternForThePhrase(phrase), 'gi'), (match: string) =>
        matchCase(replacement, match),
      ),
    line,
  )
}
