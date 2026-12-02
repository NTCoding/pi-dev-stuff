import type {
  CustomMessageEntryDraft,
  ExtensionAPI,
  TurnEndEvent,
} from '@earendil-works/pi-coding-agent'
import { LongSectionComplaints } from './section-length'

/** The words the reader sees, which leaves out the thinking and the tool calls. */
function replyText(message: TurnEndEvent['message']): string | undefined {
  if (message.role !== 'assistant') {
    return undefined
  }
  return message.content
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n\n')
}

/**
 * Sends a reply back to the agent when a section of it runs past the 4
 * paragraphs the writing rules allow without a subheading. The reply is
 * already on screen by then, so the note asks for the sections that run long
 * and nothing else.
 */
export function installReplyCheck(pi: ExtensionAPI): void {
  const complaints = new LongSectionComplaints()
  pi.on('turn_end', (event) => {
    const reply = replyText(event.message)
    const note = reply === undefined ? undefined : complaints.noteFor(reply)
    if (note === undefined) {
      return undefined
    }
    const entry: CustomMessageEntryDraft = {
      type: 'custom_message',
      customType: 'section-length',
      content: note,
      display: false,
    }
    // The entries of every handler are kept, so a note from another check on
    // the same turn is not dropped.
    return { continue: true, entries: [...event.entries, entry] }
  })
}
