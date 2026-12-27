// Pen and wash: wobbly lines, a colour laid a hair off its outline, and boxes
// in the sketchbook's isometric view.
export const U = 40
export const INK = '#2d2a3a'
export type XY = { x: number; y: number }

export const C = {
  paper: '#f8f0e0', sand: '#ead6a9', stone: '#d9d1c5', teal: '#62aaa1', sky: '#a3c6d8', navy: '#46548a',
  mustard: '#e5b550', coral: '#e2805f', cream: '#f7e9cd', wood: '#c28f5c', lilac: '#ab92cd', leaf: '#83a86c',
  pink: '#ebbfb3', soil: '#a77d57', white: '#fdf8ec', glass: '#bcd9e0', night: '#5a5f92', lit: '#ffdf8c',
}

export const n = (v: number): string => String(Math.round(v * 10) / 10)
export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const mix = (a: string, b: string, k: number): string => {
  const at = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map(i => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k).toString(16).padStart(2, '0')).join('')}`
}
export const light = (c: string, k = 0.18): string => mix(c, '#fff6e0', k)
export const shade = (c: string, k = 0.22): string => mix(c, '#3b3560', k)

export const iso = (x: number, y: number, z = 0): XY => ({ x: (x - y) * 0.866 * U, y: (x + y) * 0.5 * U - z * U })

export const hash = (s: string): number => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0
  return h
}

/** A line the way a hand draws it: a slow drift, different for every line. */
export const wobble = (pts: XY[], closed: boolean, amp = 0.7): string => {
  const f = pts[0]!
  const seed = hash(`${n(f.x)},${n(f.y)},${pts.length},${n(pts[pts.length - 1]!.x)}`)
  const a1 = (seed % 628) / 100
  const a2 = ((seed >>> 9) % 628) / 100
  const all = closed ? [...pts, f] : pts
  let out = ''
  let along = 0
  for (let i = 0; i < all.length - 1; i++) {
    const p = all[i]!
    const q = all[i + 1]!
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 0.001
    const parts = Math.max(1, Math.round(len / 34))
    for (let j = 0; j < parts; j++) {
      const s = along + (len * j) / parts
      const e = amp * (Math.sin(s * 0.05 + a1) + 0.6 * Math.sin(s * 0.13 + a2))
      const k = j / parts
      out += `${out ? 'L' : 'M'}${n(p.x + (q.x - p.x) * k - ((q.y - p.y) / len) * e)} ${n(p.y + (q.y - p.y) * k + ((q.x - p.x) / len) * e)}`
    }
    along += len
  }
  return closed ? `${out}Z` : `${out}L${n(f === pts[pts.length - 1] ? f.x : pts[pts.length - 1]!.x)} ${n(pts[pts.length - 1]!.y)}`
}

/** A filled, outlined shape. */
export const shape = (pts: XY[], fill: string, more: { line?: boolean; hatch?: boolean; w?: number } = {}): string => {
  const d = wobble(pts, true)
  const wash = `<path d="${d}" fill="${fill}" transform="translate(1 .8)"/>`
  const pencil = more.hatch ? `<path d="${d}" fill="url(#hatch)"/>` : ''
  const line = more.line === false ? '' : `<path class="k" d="${d}"${more.w ? ` stroke-width="${more.w}"` : ''}/>`
  return wash + pencil + line
}
export const stroke = (pts: XY[], more = ''): string => `<path class="k" d="${wobble(pts, false)}" ${more}/>`

export const oval = (c: XY, rx: number, ry: number, fill: string, more = ''): string =>
  `<ellipse cx="${n(c.x + 0.8)}" cy="${n(c.y + 0.6)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" ${more}/>` +
  `<ellipse class="k" cx="${n(c.x)}" cy="${n(c.y)}" rx="${n(rx)}" ry="${n(ry)}" transform="rotate(${((rx * 7 + ry * 3) % 5) - 2} ${n(c.x)} ${n(c.y)})"/>`

/** A box standing on the floor; x, y is its middle. */
export const box = (x: number, y: number, z: number, w: number, d: number, h: number, col: string, hatch = true): string => {
  const [x0, x1, y0, y1] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2]
  return (
    shape([iso(x0, y1, z + h), iso(x1, y1, z + h), iso(x1, y1, z), iso(x0, y1, z)], col) +
    shape([iso(x1, y1, z + h), iso(x1, y0, z + h), iso(x1, y0, z), iso(x1, y1, z)], shade(col), { hatch }) +
    shape([iso(x0, y0, z + h), iso(x1, y0, z + h), iso(x1, y1, z + h), iso(x0, y1, z + h)], light(col, 0.3))
  )
}
