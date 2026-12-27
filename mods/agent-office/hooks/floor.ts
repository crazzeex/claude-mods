// The floor plan, in metres: +x runs down-right on screen, +y down-left.
// Two floating rooms: the team space, and the focus zone where desks pop up.
import type { Place } from '../types'

export type Spot = { x: number; y: number }
export const TEAM = { w: 11.2, d: 9 }
export const CELL = 4.9
export const BOARDS = 3
export const LOUNGE = 4

export type Floor = { focus: Spot; cols: number; rows: number; isWide: boolean }

export const floorFor = (isWide: boolean, seats: number): Floor => {
  let cols = isWide ? 3 : 2
  let rows = 2
  while (cols * rows < seats) {
    if (cols <= rows) cols++
    else rows++
  }
  return { focus: isWide ? { x: 12.1, y: 4.2 } : { x: 10.1, y: 10.2 }, cols, rows, isWide }
}

/** Fills the near corner of the zone first, and keeps a seat's cell as it grows. */
const cell = (f: Floor, seat: number): { i: number; j: number } => {
  const first = f.isWide ? 3 : 2
  if (seat < first * 2) return { i: seat % first, j: Math.floor(seat / first) }
  let cols = first
  let rows = 2
  let at = first * 2
  for (;;) {
    if (cols <= rows) {
      if (seat < at + rows) return { i: cols, j: seat - at }
      at += rows
      cols++
    } else {
      if (seat < at + cols) return { i: seat - at, j: rows }
      at += cols
      rows++
    }
  }
}

export const deskSpot = (f: Floor, seat: number): Spot => {
  const c = cell(f, seat)
  return { x: f.focus.x + (c.i + 0.5) * CELL, y: f.focus.y + (c.j + 0.5) * CELL }
}

const HUDDLES: [Spot, Spot][] = [
  [{ x: 2.5, y: 2 }, { x: 4.2, y: 1.8 }],
  [{ x: 1.6, y: 5.8 }, { x: 1.8, y: 4 }],
  [{ x: 4.5, y: 6.7 }, { x: 6, y: 6.4 }],
]

export const spotOf = (f: Floor, p: Place): Spot => {
  switch (p.at) {
    case 'door': return { x: 0.25, y: 8.1 }
    case 'lead': return { x: 9.5, y: 1.4 }
    case 'visit': return { x: 7.7 - p.slot * 0.55, y: 2 + p.slot * 0.55 }
    case 'huddle': return HUDDLES[p.board]![p.side]!
    case 'lounge': return { x: 7.95 + p.slot * 0.8, y: 7.2 - (p.slot % 2) * 0.35 }
    case 'desk': { const d = deskSpot(f, p.seat); return { x: d.x, y: d.y - 0.45 } }
  }
}

/** Where people may walk: named corners, and which join up. */
const CORNERS: Record<string, Spot> = {
  door: { x: 0.9, y: 8.1 }, a: { x: 3, y: 8.1 }, m: { x: 3, y: 5 }, b: { x: 3, y: 3.4 },
  jam: { x: 5.2, y: 8.1 }, e: { x: 7.3, y: 8.1 }, c: { x: 7.3, y: 4 }, rest: { x: 9, y: 8.1 }, out: { x: 10.6, y: 8.1 },
}
const JOINS: [string, string][] = [
  ['door', 'a'], ['a', 'm'], ['m', 'b'], ['a', 'jam'], ['jam', 'e'], ['e', 'c'], ['e', 'rest'], ['rest', 'out'],
]

const between = (from: string, to: string, seen: string[] = []): string[] | undefined => {
  if (from === to) return [...seen, to]
  for (const [a, b] of JOINS) {
    const next = a === from ? b : b === from ? a : undefined
    if (next === undefined || seen.includes(next)) continue
    const found = between(next, to, [...seen, from])
    if (found) return found
  }
  return undefined
}

/** The way from a place out to the nearest corner. */
const exit = (f: Floor, p: Place): { corner: string; way: Spot[] } => {
  const s = spotOf(f, p)
  switch (p.at) {
    case 'door': return { corner: 'door', way: [s] }
    case 'lead': return { corner: 'c', way: [s, { x: 8, y: 1.4 }, { x: 7.3, y: 2.4 }] }
    case 'visit': return { corner: 'c', way: [s] }
    case 'huddle': return { corner: (['b', 'm', 'jam'] as const)[p.board]!, way: [s] }
    case 'lounge': return { corner: 'rest', way: [s, { x: s.x, y: 8.1 }] }
    case 'desk': {
      const lane = s.y - 1.7
      const side = f.focus.x + 0.45
      const gate = f.isWide
        ? [{ x: side, y: 8.1 }]
        : [{ x: side, y: f.focus.y + 0.4 }]
      return { corner: 'out', way: [s, { x: s.x, y: lane }, { x: side, y: lane }, ...gate] }
    }
  }
}

const isSame = (a: Spot, b: Spot): boolean => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01

export const route = (f: Floor, from: Place, to: Place): Spot[] => {
  const a = exit(f, from)
  const b = exit(f, to)
  if (from.at === 'desk' && to.at === 'desk') {
    return [...a.way.slice(0, 3), ...b.way.slice(0, 3).reverse()]
  }
  const corners = (between(a.corner, b.corner) ?? []).map(c => CORNERS[c]!)
  return [...a.way, ...corners, ...b.way.slice().reverse()].filter((s, i, all) => i === 0 || !isSame(s, all[i - 1]!))
}

const RULER = floorFor(true, 6)
/** How long a walk takes: brisk, so the office keeps up with the work. */
export const walkTime = (from: Place, to: Place): number => {
  const way = route(RULER, from, to)
  const far = way.reduce((sum, s, i) => (i === 0 ? 0 : sum + Math.hypot(s.x - way[i - 1]!.x, s.y - way[i - 1]!.y)), 0)
  return Math.round(Math.min(4200, Math.max(900, far * 190)))
}
