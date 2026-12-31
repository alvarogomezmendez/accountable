import { expect, test } from 'vitest'
import { anActivity } from '../testing/records'
import { followUpState, parentOf, typeName, whatHappened } from './activities'

test('a stage change says where the deal moved, and anything else says what was typed', () => {
  const move = anActivity({
    type: 'stage_change',
    description: '',
    from_stage: 'proposal',
    to_stage: 'negotiation',
  })
  expect(typeName(move.type)).toBe('Stage change')
  expect(whatHappened(move)).toBe('Moved from Proposal to Negotiation')

  const call = anActivity({ type: 'call', description: 'Agreed the price' })
  expect(typeName(call.type)).toBe('Call')
  expect(whatHappened(call)).toBe('Agreed the price')
})

test('a follow-up is due on its day, and overdue from the next', () => {
  expect(followUpState('2026-06-18', '2026-06-17')).toBe('upcoming')
  expect(followUpState('2026-06-17', '2026-06-17')).toBe('today')
  expect(followUpState('2026-06-17', '2026-06-18')).toBe('overdue')
})

test('an activity belongs to its deal or its contact', () => {
  const onDeal = anActivity({ contact: null, deal: { id: 7, name: 'Website' } })
  expect(parentOf(onDeal)).toEqual({ name: 'Website', path: '/deals/7' })
  const onContact = anActivity({ contact: { id: 3, name: 'Ana Silva' }, deal: null })
  expect(parentOf(onContact)).toEqual({ name: 'Ana Silva', path: '/contacts/3' })
})
