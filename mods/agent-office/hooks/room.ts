// Everything that stands still: the page, the two rooms and what is in them.
import type { Floor } from './floor'
import { CELL, deskSpot, TEAM } from './floor'
import { box, C, iso, light, mix, n, oval, shade, shape, stroke, type XY } from './ink'
import { glow, type Sky } from './sky'
import { write } from './type'

const WALL = 2.3
/** A point on the back-right wall (along x), or the back-left one (along y). */
const onX = (x: number, z: number): XY => iso(x, 0, z)
const onY = (y: number, z: number): XY => iso(0, y, z)
type Wall = (along: number, z: number) => XY

const panel = (at: Wall, a: number, b: number, z0: number, z1: number, fill: string, more = {}): string =>
  shape([at(a, z1), at(b, z1), at(b, z0), at(a, z0)], fill, more)

const notes = (at: Wall, list: [number, number, string][]): string =>
  list.map(([a, z, col]) => shape([at(a, z + 0.24), at(a + 0.3, z + 0.24), at(a + 0.3, z), at(a, z)], col, { w: 0.9 })).join('')

const label = (at: Wall, a: number, z: number, s: string, size: number, fill = '#2d2a3a'): string => {
  const p = at(a, z)
  const isX = at(1, 0).x > 0
  // The back-left wall reads from its far end up to the corner.
  return write(s, `matrix(.866 ${isX ? '.5' : '-.5'} 0 1 ${n(p.x)} ${n(p.y)})`, { size, fill })
}

/** Lettering painted on the floor, running down-right. */
const floorText = (s: string, x: number, y: number, size: number, fill: string): string => {
  const p = iso(x, y)
  return write(s, `matrix(.866 .5 -.866 .5 ${n(p.x)} ${n(p.y)})`, { size, fill, spacing: 2 })
}

const slab = (x: number, y: number, w: number, d: number, top: string): string => {
  const deep = 0.5
  const [r, b, l] = [iso(x + w, y), iso(x + w, y + d), iso(x, y + d)]
  const drop = (p: XY, k: number): XY => ({ x: p.x, y: p.y + k })
  const h = deep * 40
  return (
    `<path d="M${n(l.x)} ${n(l.y + h)}L${n(b.x)} ${n(b.y + h)}L${n(r.x)} ${n(r.y + h)}L${n(r.x + 22)} ${n(r.y + h + 13)}L${n(b.x + 8)} ${n(b.y + h + 20)}L${n(l.x + 8)} ${n(l.y + h + 14)}Z" fill="#2d2a3a" opacity=".1"/>` +
    shape([l, b, drop(b, h), drop(l, h)], C.soil) +
    shape([b, r, drop(r, h), drop(b, h)], shade(C.soil), { hatch: true }) +
    shape([iso(x, y), r, b, l], top)
  )
}

const boards = (x: number, y: number, w: number, d: number, every: number): string => {
  let out = ''
  for (let k = every; k < d - 0.1; k += every) out += `M${n(iso(x, y + k).x)} ${n(iso(x, y + k).y)}L${n(iso(x + w, y + k).x)} ${n(iso(x + w, y + k).y)}`
  return `<path d="${out}" stroke="#2d2a3a" stroke-opacity=".09" stroke-width="1.2" fill="none"/>`
}

const rug = (x: number, y: number, r: number, col: string): string => {
  const c = iso(x, y)
  const ring = (k: number, fill: string, more = '') =>
    `<ellipse cx="${n(c.x)}" cy="${n(c.y)}" rx="${n(r * k * 49)}" ry="${n(r * k * 28)}" fill="${fill}" ${more}/>`
  return ring(1, light(col, 0.35), 'stroke="#2d2a3a" stroke-width="1.2" stroke-opacity=".55"') +
    ring(0.86, 'none', `stroke="${shade(col, 0.1)}" stroke-width="2" stroke-dasharray="7 6"`)
}

const plant = (x: number, y: number, s = 1): string => {
  const p = iso(x, y)
  const leaf = (dx: number, dy: number, bend: number) =>
    `<path class="k" fill="${dx % 2 ? C.leaf : shade(C.leaf, 0.12)}" d="M0-18Q${bend - 6} ${dy * 0.6} ${dx} ${dy}Q${bend + 7} ${dy * 0.5} 3-18Z"/>`
  return (
    `<g transform="translate(${n(p.x)} ${n(p.y)}) scale(${s})"><ellipse cx="5" cy="1" rx="17" ry="6" fill="#2d2a3a" opacity=".13"/>` +
    leaf(-24, -40, -14) + leaf(21, -44, 13) + leaf(-11, -56, -8) + leaf(12, -58, 5) + leaf(1, -50, -1) +
    `<path class="k" fill="${C.coral}" d="M-11-19 11-20 8 1-8 1Z"/><path class="k" fill="${light(C.coral)}" d="M-13-24 13-24 12-18-12-18Z"/></g>`
  )
}

const pouf = (x: number, y: number, col: string): string => {
  const p = iso(x, y)
  return `<ellipse cx="${n(p.x + 4)}" cy="${n(p.y + 2)}" rx="18" ry="7" fill="#2d2a3a" opacity=".13"/><path class="k" fill="${col}" d="M${n(p.x - 15)} ${n(p.y - 11)}q-2 13 15 13t15-13z"/><ellipse class="k" cx="${n(p.x)}" cy="${n(p.y - 11)}" rx="15" ry="7" fill="${light(col, 0.3)}"/>`
}

const windowOn = (at: Wall, a: number, b: number, sky: Sky): string => {
  const mid = (a + b) / 2
  const isNight = !sky.isDay
  const city = isNight ? shade(C.night, 0.4) : mix(C.sky, C.navy, 0.35)
  const step = (b - a) / 5
  const tops = [1.25, 1.55, 1.15, 1.42, 1.2]
  const line = tops.flatMap((t, i) => [at(a + step * i, t), at(a + step * (i + 1), t)])
  const lit = isNight
    ? tops.map((t, i) => { const p = at(a + step * (i + 0.5), t - 0.16); return `<rect x="${n(p.x - 1.5)}" y="${n(p.y - 2)}" width="3" height="4" fill="${C.lit}"/>` }).join('')
    : ''
  const orb = at(a + (b - a) * 0.72, 1.74)
  return (
    panel(at, a, b, 0.85, 1.95, mix(sky.high, isNight ? C.night : C.sky, 0.5)) +
    `<circle cx="${n(orb.x)}" cy="${n(orb.y)}" r="5" fill="${isNight ? '#fff6e0' : C.lit}" stroke="#2d2a3a" stroke-width="1"/>` +
    `<path d="M${[...line, at(b, 0.85), at(a, 0.85)].map(p => `${n(p.x)} ${n(p.y)}`).join('L')}Z" fill="${city}"/>${lit}` +
    stroke([at(mid, 1.95), at(mid, 0.85)]) + stroke([at(a, 1.95), at(b, 1.95), at(b, 0.85), at(a, 0.85), at(a, 1.95)], 'stroke-width="2.2"')
  )
}

// Fairy lights along the top of both walls.
const BULBS: XY[] = [onY, onX].flatMap((at, wall) =>
  Array.from({ length: wall ? 14 : 8 }, (_, i) => at(0.4 + i * 0.8, 2.2 - 0.07 * (i % 2))))
const cable = (at: Wall, to: number): string =>
  stroke(Array.from({ length: Math.round(to / 0.8) + 1 }, (_, i) => at(i * 0.8, i % 2 ? 2.16 : 2.26)), 'stroke-width="1" opacity=".6"')
const bulbs = (fill: string): string =>
  BULBS.map(p => `<circle cx="${n(p.x)}" cy="${n(p.y + 3)}" r="2.6" fill="${fill}"/>`).join('')

/** Whether a point is on, or just above, either room: no star belongs there. */
export const isOffice = (f: Floor) => (p: XY): boolean => {
  const inside = (x0: number, y0: number, x1: number, y1: number, up: number) =>
    [0, up].some(k => {
      const a = p.x / 0.866 / 40
      const b = (p.y + k) / 0.5 / 40
      const [x, y] = [(a + b) / 2, (b - a) / 2]
      return x > x0 - 0.3 && x < x1 + 0.9 && y > y0 - 0.3 && y < y1 + 0.9
    })
  return inside(0, 0, TEAM.w, TEAM.d, WALL * 40) || inside(f.focus.x, f.focus.y, f.focus.x + f.cols * CELL, f.focus.y + f.rows * CELL, 70)
}

/** Everything but the walled room, as a path: the moon rises from behind it. */
export const outline = (left: number, top: number, width: number, height: number): string => {
  const { w, d } = TEAM
  const room = [iso(-0.15, d, WALL), iso(-0.15, -0.15, WALL), iso(w, -0.15, WALL), iso(w, 0, -0.5), iso(w, d, -0.5), iso(0, d, -0.5)]
  return `M${n(left)} ${top}h${n(width)}v${n(height)}h${n(-width)}ZM${room.map(p => `${n(p.x)} ${n(p.y)}`).join('L')}Z`
}

/** Lamplight, laid over the dusk. */
export const lamps = (f: Floor, seats: number[], k: number): string => {
  if (k < 0.02) return ''
  const { w, d } = TEAM
  const pools = seats.map(seat => { const s = deskSpot(f, seat); return glow(iso(s.x, s.y, 0.7), 88, 62, k) })
  return (
    glow(iso(w * 0.5, d * 0.45, 0.4), 350, 215, k * 0.8) + pools.join('') +
    `<g opacity="${k.toFixed(2)}">${BULBS.map(p => `<circle cx="${n(p.x)}" cy="${n(p.y + 3)}" r="8" fill="#ffdf8c" opacity=".3"/>`).join('')}${bulbs('#fff3c4')}</g>`
  )
}

const team = (sky: Sky): string => {
  const { w, d } = TEAM
  const out: string[] = [slab(0, 0, w, d, light(C.sand, 0.35)), boards(0, 0, w, d, 0.75)]

  // Back walls, each with a cut edge along the top.
  out.push(
    shape([onY(d, WALL), onY(0, WALL), onY(0, 0), onY(d, 0)], light(C.teal, 0.25)),
    shape([onX(0, WALL), onX(w, WALL), onX(w, 0), onX(0, 0)], mix(C.teal, C.navy, 0.12), { hatch: true }),
    shape([iso(-0.15, d, WALL), iso(-0.15, -0.15, WALL), iso(w, -0.15, WALL), onX(w, WALL), onX(0, WALL), onY(d, WALL)], C.cream),
  )

  // Door, with its mat.
  out.push(
    panel(onY, 8.75, 7.45, 0, 1.8, '#fff3cf'),
    shape([iso(0, 7.45, 1.8), iso(0.95, 7.1, 1.8), iso(0.95, 7.1, 0), iso(0, 7.45, 0)], C.coral),
    `<circle cx="${n(iso(0.8, 7.16, 0.85).x)}" cy="${n(iso(0.8, 7.16, 0.85).y)}" r="2" fill="${C.mustard}" stroke="#2d2a3a"/>`,
    label(onY, 8.1, 1.95, 'hello!', 13),
    shape([iso(0.25, 7.6), iso(1.1, 7.6), iso(1.1, 8.6), iso(0.25, 8.6)], light(C.coral, 0.25)),
  )

  out.push(windowOn(onY, 2.7, 1.1, sky), windowOn(onX, 5.3, 6.9, sky), cable(onY, 6.4), cable(onX, w), bulbs(C.cream))

  // Stand-up: the sprint board.
  out.push(rug(3.35, 2, 1.75, C.mustard), floorText('STAND-UP', 3.35, 2.45, 16, shade(C.mustard, 0.6)))
  out.push(
    panel(onX, 2.1, 4.7, 0.65, 2.05, C.white, { w: 2 }),
    label(onX, 2.55, 1.84, 'to do', 9), label(onX, 3.4, 1.84, 'doing', 9), label(onX, 4.26, 1.84, 'done', 9),
    stroke([onX(2.98, 1.95), onX(2.98, 0.72)], 'opacity=".5"'), stroke([onX(3.84, 1.95), onX(3.84, 0.72)], 'opacity=".5"'),
    notes(onX, [
      [2.2, 1.42, C.mustard], [2.58, 1.4, C.pink], [2.22, 1.06, C.sky], [2.6, 1.02, C.mustard],
      [3.1, 1.42, C.sky], [3.45, 1.08, C.coral], [3.95, 1.42, C.leaf], [4.32, 1.4, C.leaf], [3.97, 1.06, C.leaf],
    ]),
  )

  // Retro: what went well.
  out.push(rug(1.8, 4.95, 1.6, C.lilac), floorText('RETRO', 2.05, 7.05, 16, shade(C.lilac, 0.6)))
  out.push(
    panel(onY, 6.2, 3.8, 0.65, 2.05, C.white, { w: 2 }), label(onY, 5.6, 1.82, 'keep', 10), label(onY, 4.4, 1.82, 'try', 10),
    stroke([onY(5, 1.95), onY(5, 0.75)], 'opacity=".5"'),
    notes((a, z) => onY(a, z), [
      [5.65, 1.36, C.leaf], [5.2, 1.34, C.leaf], [5.62, 0.94, C.sky], [4.5, 1.36, C.pink], [4.05, 1.34, C.mustard], [4.42, 0.94, C.lilac],
    ]),
  )

  // Planning: the lead's corner.
  out.push(rug(8.9, 2, 1.95, C.coral), floorText('PLANNING', 8.1, 3.15, 16, shade(C.coral, 0.6)))
  const bar = (a: number, b: number, z: number, col: string) =>
    shape([onX(a, z + 0.16), onX(b, z + 0.16), onX(b, z), onX(a, z)], col, { w: 0.9 })
  out.push(
    panel(onX, 7.6, 10.4, 0.65, 2.05, C.white, { w: 2 }), label(onX, 8.3, 1.82, 'roadmap', 10),
    bar(7.8, 8.7, 1.42, C.coral), bar(8.4, 9.5, 1.14, C.teal), bar(9.1, 10.2, 0.86, C.mustard),
    stroke([onX(9.55, 1.95), onX(9.55, 0.75)], `stroke-dasharray="4 4" style="stroke:${C.coral}"`),
  )

  // Design jam: a whiteboard on wheels.
  out.push(rug(5.25, 6.1, 1.7, C.sky), floorText('DESIGN JAM', 4.9, 8.6, 16, shade(C.sky, 0.6)))
  const by = 4.95
  const free: Wall = (x, z) => iso(x, by, z)
  out.push(
    `<ellipse cx="${n(free(5.4, 0).x)}" cy="${n(free(5.4, 0).y + 4)}" rx="46" ry="12" fill="#2d2a3a" opacity=".12"/>`,
    stroke([free(4.5, 0), free(4.5, 1.7)], 'stroke-width="3"'), stroke([free(6.2, 0), free(6.2, 1.7)], 'stroke-width="3"'),
    panel(free, 4.3, 6.4, 0.6, 1.85, C.white, { w: 2 }),
    stroke([free(4.55, 1.55), free(5.1, 1.55), free(5.1, 1.1), free(4.55, 1.1), free(4.55, 1.55)]),
    stroke([free(5.15, 1.32), free(5.55, 1.32)]), stroke([free(5.42, 1.42), free(5.56, 1.32), free(5.42, 1.22)]),
    oval(free(5.88, 1.32), 9, 10, C.mustard), notes(free, [[4.6, 0.74, C.pink], [5.05, 0.74, C.leaf]]),
  )

  // Lounge.
  out.push(rug(9.3, 6.7, 1.75, C.leaf), floorText('LOUNGE', 8.9, 8.75, 16, shade(C.leaf, 0.6)))
  out.push(
    box(9.5, 5.25, 0.2, 2.4, 0.35, 0.75, C.teal), box(9.5, 5.65, 0.1, 2.4, 0.75, 0.35, C.teal),
    box(8.35, 5.6, 0.1, 0.28, 0.85, 0.55, C.teal), box(10.65, 5.6, 0.1, 0.28, 0.85, 0.55, C.teal),
    shape([iso(9, 5.55, 0.85), iso(9.45, 5.6, 0.85), iso(9.45, 5.7, 0.47), iso(9, 5.65, 0.47)], C.mustard),
  )
  out.push(plant(0.7, 0.75, 1), plant(10.7, 0.7, 1.1), pouf(3.75, 5.6, C.coral), pouf(6.75, 5.5, C.lilac))
  return out.join('')
}

const focus = (f: Floor): string => {
  const { x, y } = f.focus
  const w = f.cols * CELL
  const d = f.rows * CELL
  const out = [slab(x, y, w, d, light(C.sky, 0.45)), boards(x, y, w, d, 0.75)]
  // Where a desk can appear.
  const total = f.cols * f.rows
  for (let seat = 0; seat < total; seat++) {
    const s = deskSpot(f, seat)
    const c = iso(s.x, s.y)
    out.push(
      `<ellipse cx="${n(c.x)}" cy="${n(c.y)}" rx="46" ry="26" fill="#fff6e0" fill-opacity=".35" stroke="#2d2a3a" stroke-opacity=".32" stroke-width="1.4" stroke-dasharray="6 7"/>`,
    )
  }
  out.push(floorText('FOCUS ZONE', x + w / 2 + 0.3, y + d - 0.4, 22, shade(C.sky, 0.6)))
  return out.join('')
}

const bridge = (f: Floor): string => {
  const [a, b] = f.isWide
    ? [{ x: TEAM.w - 0.1, y: 7.6 }, { x: f.focus.x + 0.1, y: 8.6 }]
    : [{ x: f.focus.x + 0.05, y: TEAM.d - 0.1 }, { x: f.focus.x + 0.95, y: f.focus.y + 0.1 }]
  const planks = [0.25, 0.5, 0.75].map(k =>
    f.isWide
      ? stroke([iso(a.x + (b.x - a.x) * k, a.y), iso(a.x + (b.x - a.x) * k, b.y)], 'opacity=".6"')
      : stroke([iso(a.x, a.y + (b.y - a.y) * k), iso(b.x, a.y + (b.y - a.y) * k)], 'opacity=".6"'))
  return shape([iso(a.x, a.y), iso(b.x, a.y), iso(b.x, b.y), iso(a.x, b.y)], C.wood) + planks.join('')
}

/** What stands in front of the people: drawn after them. */
export const foreground = (f: Floor): string => {
  const cat = iso(10.65, 6.95)
  return (
    plant(0.7, TEAM.d - 0.35, 0.8) +
    plant(f.focus.x + f.cols * CELL - 0.5, f.focus.y + 0.55, 1) + plant(f.focus.x + 0.55, f.focus.y + f.rows * CELL - 0.55, 0.9) +
    `<g transform="translate(${n(cat.x)} ${n(cat.y)})"><g class="nap"><path class="k" fill="${C.mustard}" d="M-15 0q-1-14 14-14t16 14z"/><circle class="k" cx="-12" cy="-6" r="7" fill="${C.mustard}"/><path class="k" fill="${C.mustard}" d="M-18-10l0-7 6 3zM-10-13l5-4 1 7z"/><path class="k" d="M-16-6h3M-11-6h3" stroke-width="1.1"/><path class="k" d="M14-2q9 0 6-8"/></g></g>`
  )
}

export const room = (f: Floor, sky: Sky): string => {
  // The further room first, so the nearer one sits over its edge.
  return team(sky) + focus(f) + bridge(f)
}
