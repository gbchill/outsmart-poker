import type { HandClass } from '../../engine/combos.ts'
import { parseRange, rangePercent } from '../../engine/ranges.ts'

/*
 * Simplified baseline opening ranges for 6-max, 100bb, raise first in
 * (everyone before you folded). They are a teaching baseline written for
 * Outsmart, not solver output: real strategies mix some hands and adjust to
 * the players behind. What they do get right is the shape: later seats open
 * wider, and each seat's range contains every earlier seat's.
 */

export const SEATS = ['UTG', 'HJ', 'CO', 'BTN', 'SB'] as const
export type Seat = (typeof SEATS)[number]

export const SEAT_NAMES: Record<Seat, string> = {
  UTG: 'under the gun',
  HJ: 'hijack',
  CO: 'cutoff',
  BTN: 'button',
  SB: 'small blind',
}

/** Where you sit, as a phrase: "under the gun", "on the button". */
export const SEAT_PHRASE: Record<Seat, string> = {
  UTG: 'under the gun',
  HJ: 'in the hijack',
  CO: 'in the cutoff',
  BTN: 'on the button',
  SB: 'in the small blind',
}

/** Where an open comes from: "under the gun", "from the cutoff". */
export const SEAT_FROM: Record<Seat, string> = {
  UTG: 'under the gun',
  HJ: 'from the hijack',
  CO: 'from the cutoff',
  BTN: 'from the button',
  SB: 'from the small blind',
}

/** The seat as an adjective: "the under-the-gun range", "the button range". */
export const SEAT_ADJ: Record<Seat, string> = {
  UTG: 'under-the-gun',
  HJ: 'hijack',
  CO: 'cutoff',
  BTN: 'button',
  SB: 'small blind',
}

/** Players still to act behind each seat when it's folded to you (6-max). */
export const PLAYERS_BEHIND: Record<Seat, number> = { UTG: 5, HJ: 4, CO: 3, BTN: 2, SB: 1 }

export const RFI_NOTATION: Record<Seat, string> = {
  UTG: '22+, A2s+, KTs+, QTs+, JTs, T9s, 98s, AJo+, KQo',
  HJ: '22+, A2s+, K9s+, Q9s+, J9s+, T9s, 98s, 87s, ATo+, KJo+',
  CO: '22+, A2s+, K6s+, Q8s+, J8s+, T8s+, 97s+, 87s-54s, A8o+, KTo+, QTo+, JTo',
  BTN: '22+, A2s+, K2s+, Q2s+, J5s+, T6s+, 96s+, 86s+, 75s+, 64s+, 53s+, 43s, A2o+, K8o+, Q9o+, J9o+, T9o, 98o, 87o',
  SB: '22+, A2s+, K2s+, Q4s+, J6s+, T7s+, 96s+, 86s+, 75s+, 64s+, 53s+, A2o+, K9o+, Q9o+, J9o+, T9o',
}

export const RFI: Record<Seat, ReadonlySet<HandClass>> = {
  UTG: parseRange(RFI_NOTATION.UTG),
  HJ: parseRange(RFI_NOTATION.HJ),
  CO: parseRange(RFI_NOTATION.CO),
  BTN: parseRange(RFI_NOTATION.BTN),
  SB: parseRange(RFI_NOTATION.SB),
}

/** Share of all 1,326 starting hands each seat opens. */
export const RFI_PERCENT: Record<Seat, number> = {
  UTG: rangePercent(RFI.UTG),
  HJ: rangePercent(RFI.HJ),
  CO: rangePercent(RFI.CO),
  BTN: rangePercent(RFI.BTN),
  SB: rangePercent(RFI.SB),
}

/** The tightest seat that opens this hand, or null if no seat does. */
export function firstSeatOpening(cls: HandClass): Seat | null {
  for (const seat of ['UTG', 'HJ', 'CO', 'BTN'] as const) if (RFI[seat].has(cls)) return seat
  return RFI.SB.has(cls) ? 'SB' : null
}
