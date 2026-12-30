import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { api } from './api'
import type { DealRow } from './api-types'
import { sayProblem } from './components/Messages'
import { moveCard } from './lib/board'
import type { Stage } from './lib/stages'
import { useDeals } from './queries'

// Moves are saved one at a time, in the order they were made, so a quick one can't overtake a slow one.
let queue: Promise<unknown> = Promise.resolve()

/** The deals on the board. A move shows at once, and is undone if it can't be saved. */
export function useBoard() {
  const query = useDeals()
  const client = useQueryClient()
  // The board with its unsaved moves. Once they're saved it stays until newer deals have loaded, so nothing jumps.
  const [moved, setMoved] = useState<{ deals: DealRow[]; until: number }>()
  const waiting = useRef(0)
  const failed = useRef(false)

  const deals = moved && query.dataUpdatedAt <= moved.until ? moved.deals : query.data

  const move = (id: number, stage: Stage, place: number) => {
    if (!deals) return
    const { deals: next, before } = moveCard(deals, id, stage, place)
    const { name } = next.find(deal => deal.id === id)!
    setMoved({ deals: next, until: Infinity })
    waiting.current++
    queue = queue.then(async () => {
      try {
        await api.moveDeal(id, { stage, before_deal_id: before })
      } catch (error) {
        failed.current = true
        sayProblem(`Couldn't move ${name}.`, error)
      }
      if (--waiting.current > 0) return
      if (failed.current) {
        failed.current = false
        setMoved(undefined)
      } else {
        const until = client.getQueryState(['deals'])?.dataUpdatedAt ?? 0
        setMoved(shown => shown && { ...shown, until })
      }
      await client.invalidateQueries()
    })
  }

  return { query, deals, move }
}
