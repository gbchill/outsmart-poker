/// <reference lib="webworker" />
import type { Card } from '../engine/cards.ts'
import {
  equityExact,
  equityMonteCarlo,
  exactBoardCount,
  type EquityResult,
  type Hand,
} from '../engine/equity.ts'

export interface EquityRequest {
  id: number
  /** Each player's possible hands: one hand, or a whole range. */
  players: Hand[][]
  board: Card[]
  samples?: number
}

export type EquityResponse =
  | { id: number; ok: true; result: EquityResult; ms: number }
  | { id: number; ok: false; error: string }

const MAX_EXACT_BOARDS = 2_000_000

self.onmessage = (e: MessageEvent<EquityRequest>) => {
  const { id, players, board, samples = 200_000 } = e.data
  const start = performance.now()
  try {
    const allKnown = players.every((p) => p.length === 1)
    const result =
      allKnown && exactBoardCount(players.length, board.length) <= MAX_EXACT_BOARDS
        ? equityExact(
            players.map((p) => p[0]!),
            board,
          )
        : equityMonteCarlo(players, board, { samples, seed: Date.now() >>> 0 })
    const response: EquityResponse = { id, ok: true, result, ms: performance.now() - start }
    self.postMessage(response)
  } catch (err) {
    const response: EquityResponse = {
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
    self.postMessage(response)
  }
}
