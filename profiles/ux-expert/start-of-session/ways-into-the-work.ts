export type WayIntoTheWork = Readonly<{
  label: string
  request: string
}>

/**
 * The ways in offered when a session opens. Each request names the work and
 * the question that starts it, because impeccable needs a real target before
 * it can do anything useful.
 */
export const waysIntoTheWork: readonly WayIntoTheWork[] = [
  {
    label: 'Design something new',
    request:
      'Design something new with me. Ask me what the surface is, who uses it and what success looks like, then do the work through impeccable.',
  },
  {
    label: 'Shape the experience before code',
    request:
      'Shape the experience with me before any code. Ask me what I am shaping and who it is for, then do the work through impeccable.',
  },
  {
    label: 'Critique a screen',
    request:
      'Critique a screen. Ask me which screen or component, then critique it through impeccable and rank what to fix first.',
  },
  {
    label: 'Audit accessibility and performance',
    request:
      'Audit a page. Ask me which page or component, then audit accessibility and performance through impeccable.',
  },
  {
    label: 'Polish before release',
    request:
      'Polish what is about to ship. Ask me what is going out, then polish it through impeccable.',
  },
  {
    label: 'Capture the design system',
    request:
      'Capture the design system. Ask me which parts of the product to document, then capture them through impeccable.',
  },
]
