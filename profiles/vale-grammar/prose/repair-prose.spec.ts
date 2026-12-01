import { describe, expect, it } from 'vitest'
import { repairProse } from './repair-prose'

describe('repairing prose', () => {
  it('deletes an emoji from the line that reported it', () => {
    expect(
      repairProse('## ❓ What does an index do?', [{ check: 'Editorial.EditorialEmoji', line: 1 }]),
    ).toBe('## What does an index do?')
  })

  it('uses the American spelling and keeps the capital letter', () => {
    const repaired = repairProse('The Colour and the behaviour.', [
      { check: 'Editorial.EditorialSpelling', line: 1 },
    ])

    expect(repaired).toBe('The Color and the behavior.')
  })

  it('deletes a paragraph label', () => {
    const repaired = repairProse('**Evidence.** The trade is visible in the plan.', [
      { check: 'Editorial.EditorialLabel', line: 1 },
    ])

    expect(repaired).toBe('The trade is visible in the plan.')
  })

  it('deletes an opening and capitalises what follows', () => {
    expect(
      repairProse('Sure, I can write that to a page.', [
        { check: 'Editorial.EditorialOpener', line: 1 },
      ]),
    ).toBe('I can write that to a page.')
    expect(
      repairProse('Sure, the system shall store the centre.', [
        { check: 'Editorial.EditorialOpener', line: 1 },
      ]),
    ).toBe('The system shall store the centre.')
  })

  it('writes per cent and repairs a hedge without losing the number', () => {
    const repaired = repairProse('It is important to note that 50% of the rows were missing.', [
      { check: 'Editorial.EditorialHedge', line: 1 },
      { check: 'Editorial.EditorialPercent', line: 1 },
    ])

    expect(repaired).toBe('50 per cent of the rows were missing.')
  })

  it('turns an em dash into a full stop when a capital letter follows', () => {
    const line = '**FR-1 — One record per employee.** The system must hold one record.'
    expect(repairProse(line, [{ check: 'Editorial.EditorialEmDash', line: 1 }])).toBe(
      '**FR-1. One record per employee.** The system must hold one record.',
    )
  })

  it('turns an em dash into a comma when the sentence carries on', () => {
    const line = 'The export wrote 4,000 rows — 36,000 short.'
    expect(repairProse(line, [{ check: 'Editorial.EditorialEmDash', line: 1 }])).toBe(
      'The export wrote 4,000 rows, 36,000 short.',
    )
  })

  it('drops the comma before and', () => {
    expect(
      repairProse('It destroys the records, and it does not save space.', [
        { check: 'Editorial.EditorialCommaAnd', line: 1 },
      ]),
    ).toBe('It destroys the records and it does not save space.')
  })

  it('leaves a fault that needs the sentence written again', () => {
    const line = 'The system shall store the centre.'
    expect(repairProse(line, [{ check: 'Editorial.EditorialShall', line: 1 }])).toBe(line)
  })

  it('changes only the reported line', () => {
    const text = 'The colour of the page.\nThe colour of the row.'
    expect(repairProse(text, [{ check: 'Editorial.EditorialSpelling', line: 2 }])).toBe(
      'The colour of the page.\nThe color of the row.',
    )
  })
})
