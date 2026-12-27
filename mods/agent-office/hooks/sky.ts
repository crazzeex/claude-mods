// The world outside the office, by the clock on the wall: what colour the sky is,
// where the sun or moon stands, and how much lamplight the office needs.
import { C, INK, mix, n, type XY } from './ink'

type Hour = { at: number; high: string; low: string; dark: number }
const NIGHT = { high: '#4a5188', low: '#7a78a8', dark: 0.42 }
const DAY: Hour[] = [
  { at: 0, ...NIGHT },
  { at: 5, ...NIGHT },
  { at: 6, high: '#a9a3cc', low: '#f2b9a4', dark: 0.16 },
  { at: 7, high: '#c3d6e6', low: '#fbdcb8', dark: 0.02 },
  { at: 9, high: '#b7d8e6', low: '#f8f0e0', dark: 0 },
  { at: 15.5, high: '#b7d8e6', low: '#f8f0e0', dark: 0 },
  { at: 17.5, high: '#cfd3da', low: '#f9d49c', dark: 0 },
  { at: 18.6, high: '#c0a3bf', low: '#f2a27c', dark: 0.08 },
  { at: 19.4, high: '#7a72a6', low: '#d58f95', dark: 0.26 },
  { at: 20.5, ...NIGHT },
  { at: 24, ...NIGHT },
]
const SUNRISE = 6
const SUNSET = 19

export type Sky = {
  high: string
  low: string
  /** How strong the evening tint is, 0 by day. */
  dark: number
  /** How brightly the lamps burn, 0 to 1. */
  lamps: number
  isDay: boolean
  /** How far the sun, or the moon, is along its way: 0 to 1. */
  along: number
  /** Lettering that reads on this sky. */
  ink: string
}

const lightness = (c: string): number =>
  [0.299, 0.587, 0.114].reduce((sum, k, i) => sum + k * parseInt(c.slice(1 + i * 2, 3 + i * 2), 16), 0) / 255

export const skyAt = (now: number): Sky => {
  const d = new Date(now)
  const h = d.getHours() + d.getMinutes() / 60
  const i = DAY.findIndex(k => k.at > h)
  const [a, b] = [DAY[i - 1]!, DAY[i]!]
  const k = (h - a.at) / (b.at - a.at)
  const isDay = h >= SUNRISE && h < SUNSET
  const dark = a.dark + (b.dark - a.dark) * k
  const high = mix(a.high, b.high, k)
  return {
    high, low: mix(a.low, b.low, k), dark, lamps: Math.min(1, dark / 0.3), isDay,
    along: isDay ? (h - SUNRISE) / (SUNSET - SUNRISE) : ((h - SUNSET + 24) % 24) / (24 - SUNSET + SUNRISE),
    ink: lightness(mix(high, '#2b2f5e', dark)) > 0.5 ? INK : C.white,
  }
}

export type Frame = { left: number; top: number; width: number; height: number; isWide: boolean }

/** Up from behind the office wall, over the top, and down on the right. */
const orbAt = (s: Sky, f: Frame): XY & { fade: number } => {
  const swing = 2 * s.along - 1
  const drop = swing < 0 ? 150 : f.isWide ? 300 : 90
  return {
    x: f.left + f.width * (0.42 + 0.52 * s.along), y: f.top + 60 + drop * swing * swing,
    fade: Math.min(1, s.along * 14, (1 - s.along) * 14),
  }
}

const halo = (c: XY, r: number, fill: string, k: number): string =>
  [2.3, 1.6].map(m => `<circle cx="${n(c.x)}" cy="${n(c.y)}" r="${n(r * m)}" fill="${fill}" opacity="${(k * 0.2).toFixed(2)}"/>`).join('')

const sun = (s: Sky, f: Frame): string => {
  const c = orbAt(s, f)
  // Bigger and redder near the ground.
  const low = Math.abs(2 * s.along - 1) ** 4
  const r = 25 + low * 9
  const rays = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5
    return `M${n(c.x + Math.cos(a) * (r + 8))} ${n(c.y + Math.sin(a) * (r + 8))}L${n(c.x + Math.cos(a) * (r + 15 + (i % 2) * 4))} ${n(c.y + Math.sin(a) * (r + 15 + (i % 2) * 4))}`
  }).join('')
  return `<g opacity="${c.fade.toFixed(2)}">${halo(c, r, C.lit, 1)}<path class="k" d="${rays}" opacity=".55"/><circle class="k" cx="${n(c.x)}" cy="${n(c.y)}" r="${n(r)}" fill="${mix(C.lit, C.coral, low * 0.75)}"/></g>`
}

const moon = (s: Sky, f: Frame): string => {
  const c = orbAt(s, f)
  const spot = (dx: number, dy: number, r: number) => `<circle cx="${n(c.x + dx)}" cy="${n(c.y + dy)}" r="${r}" fill="#d9d1c5"/>`
  return `<g clip-path="url(#outside)" opacity="${c.fade.toFixed(2)}">${halo(c, 23, '#fff6e0', 0.7)}<circle class="k" cx="${n(c.x)}" cy="${n(c.y)}" r="23" fill="#fff6e0"/>${spot(-8, -6, 5)}${spot(7, 4, 6.5)}${spot(-5, 11, 3)}</g>`
}

const cloud = (x: number, y: number, k: number, fill: string, i: number): string =>
  `<g class="drift${i % 2}"><g transform="translate(${n(x)} ${n(y)}) scale(${k})"><path d="M-46 12C-66 10-62-12-42-11-40-32-10-36-2-20 10-34 36-26 34-9 56-13 62 11 42 12Z" fill="${fill}" transform="translate(2 2)"/><path class="k" stroke-opacity=".5" d="M-46 12C-66 10-62-12-42-11-40-32-10-36-2-20 10-34 36-26 34-9 56-13 62 11 42 12ZM-28-4q8-9 17-3M12-6q8-7 15-1"/></g></g>`

/** The page behind the office. */
export const behind = (s: Sky, f: Frame): string => {
  const all = `x="${n(f.left)}" y="${f.top}" width="${n(f.width)}" height="${n(f.height)}"`
  const spots = f.isWide
    ? [[0.63, 0.2, 1], [0.87, 0.33, 0.8], [0.13, 0.66, 0.95], [0.27, 0.9, 0.75], [0.93, 0.93, 0.7]]
    : [[0.8, 0.07, 0.7], [0.1, 0.65, 0.7], [0.88, 0.57, 0.65], [0.13, 0.93, 0.7]]
  const fill = mix(C.white, mix(s.high, s.low, 0.6), 0.12 + s.lamps * 0.45)
  return (
    `<rect ${all} fill="url(#sky)"/><rect ${all} fill="url(#grid)"/>` + (s.isDay ? sun(s, f) : '') +
    spots.map(([x, y, k], i) => cloud(f.left + f.width * x!, f.top + f.height * y!, k!, fill, i)).join('')
  )
}

/** Dusk over everything, then what shines through it. */
export const over = (s: Sky, f: Frame, isOffice: (p: XY) => boolean): string => {
  if (s.dark < 0.01) return ''
  const tint = `<rect x="${n(f.left)}" y="${f.top}" width="${n(f.width)}" height="${n(f.height)}" fill="#2b2f5e" opacity="${s.dark.toFixed(2)}"/>`
  const sets = ['', '']
  // The same stars every night, in no order the eye can find.
  for (let i = 1; i <= 90; i++) {
    const p = { x: f.left + f.width * ((i * 0.7549) % 1), y: f.top + f.height * ((i * 0.5698) % 1) }
    const isTitle = p.x < f.left + 240 && p.y < f.top + 85
    if (!isTitle && !isOffice(p)) sets[i % 2] += `M${n(p.x)} ${n(p.y)}h.1`
  }
  const stars = sets.map((d, i) => `<path class="star${i}" d="${d}" stroke-width="${i ? 2.2 : 3.4}"/>`).join('')
  const shine = Math.max(0, (s.dark - 0.18) / 0.24)
  return tint + `<g stroke="#fff6e0" stroke-linecap="round" opacity="${shine.toFixed(2)}">${stars}</g>` + (s.isDay ? '' : moon(s, f))
}

export const skyDefs = (s: Sky, outside: string): string =>
  `<linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="${s.high}"/><stop offset=".8" stop-color="${s.low}"/></linearGradient>` +
  `<radialGradient id="lamp"><stop offset="0" stop-color="#ffdf8c" stop-opacity=".6"/><stop offset=".5" stop-color="#ffcf7a" stop-opacity=".26"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>` +
  `<clipPath id="outside"><path clip-rule="evenodd" d="${outside}"/></clipPath>`

/** A pool of lamplight. */
export const glow = (c: XY, rx: number, ry: number, k: number): string =>
  `<ellipse cx="${n(c.x)}" cy="${n(c.y)}" rx="${rx}" ry="${ry}" fill="url(#lamp)" opacity="${k.toFixed(2)}"/>`

export const skyCss = (phase: number): string =>
  `@keyframes drift{from{transform:translateX(-16px)}to{transform:translateX(16px)}}@keyframes twinkle{0%,100%{opacity:1}50%{opacity:.35}}` +
  `.drift0{animation:drift 38s ease-in-out ${phase}ms infinite alternate}.drift1{animation:drift 51s ease-in-out ${phase}ms infinite alternate-reverse}` +
  `.star0{animation:twinkle 5s ease-in-out ${phase}ms infinite}.star1{animation:twinkle 7s ease-in-out ${phase - 2000}ms infinite}`
