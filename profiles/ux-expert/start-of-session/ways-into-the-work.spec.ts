import { describe, expect, it } from 'vitest'
import { waysIntoTheWork } from './ways-into-the-work'

describe('ways into the work', () => {
  it('offers a distinct label for every way in', () => {
    const labels = waysIntoTheWork.map((way) => way.label)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('starts every request with a question for the user', () => {
    expect(waysIntoTheWork.every((way) => way.request.includes('Ask me'))).toBe(true)
  })

  it('names no skill file, so the agent has no path to search for', () => {
    const namesAPath = waysIntoTheWork.some(
      (way) => way.request.includes('SKILL.md') || way.request.includes('.pi/skills'),
    )
    expect(namesAPath).toBe(false)
  })
})
