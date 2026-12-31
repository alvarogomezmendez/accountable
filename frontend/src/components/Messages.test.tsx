import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { clearMessages, Messages, say, sayProblem } from './Messages'

const shown = () =>
  within(screen.getByRole('region', { name: 'Messages' }))
    .queryAllByRole('listitem')
    .map(message => message.textContent)

beforeEach(() => void render(<Messages />))
afterEach(() => act(clearMessages))

test('a new message takes the last one’s place, but a problem stays', () => {
  act(() => sayProblem("Couldn't move Website.", new Error('Try again later.')))
  act(() => say('Deal saved'))
  act(() => say('Contact saved'))
  expect(shown()).toEqual(["Couldn't move Website. Try again later.", 'Contact saved'])
})

test('a problem without a reason says to try again', () => {
  act(() => sayProblem("Couldn't move Website.", undefined))
  expect(shown()).toEqual(["Couldn't move Website. Try again."])
})

test('only the latest problems are kept', () => {
  act(() => ['One.', 'Two.', 'Three.', 'Four.'].forEach(what => sayProblem(what, new Error('Why.'))))
  expect(shown()).toEqual(['Two. Why.', 'Three. Why.', 'Four. Why.'])
})

test('a message can be closed', async () => {
  act(() => sayProblem("Couldn't move Website.", new Error('Why.')))
  act(() => say('Deal saved'))
  await userEvent.click(screen.getAllByRole('button', { name: 'Close message' })[0]!)
  await waitFor(() => expect(shown()).toEqual(['Deal saved']))
})

test('a message goes away by itself, and a problem stays longer', () => {
  vi.useFakeTimers()
  try {
    act(() => sayProblem("Couldn't move Website.", new Error('Why.')))
    act(() => say('Deal saved'))
    act(() => vi.advanceTimersByTime(5000))
    expect(shown()).toEqual(["Couldn't move Website. Why."])
    act(() => vi.advanceTimersByTime(6000))
    expect(shown()).toEqual([])
  } finally {
    vi.useRealTimers()
  }
})
