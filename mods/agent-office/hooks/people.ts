// The team, drawn in the sketchbook's small-folk style.
import type { Person } from '../types'
import { C, hash, light, shade } from './ink'

const SKIN = ['#f3cfa8', '#e8b98f', '#c48a5e', '#9a6640', '#6f4630', '#f6d9bd']
const HAIR = ['#4a3b45', '#6a4a52', '#8a5a34', '#c9803f', '#d8d0c8', '#33303f']
const TOPS = [C.teal, C.mustard, C.navy, C.lilac, C.leaf, C.sky, C.pink, '#cb7560']
/** The usual types each have a coat of their own. */
const COATS: Record<string, string> = {
  Explore: C.mustard, Plan: C.navy, 'general-purpose': C.teal, claude: C.sky,
  'claude-code-guide': C.lilac, 'code-reviewer': '#cb7560', teammate: C.leaf,
}
const CUTS = ['bob', 'bun', 'curls', 'short', 'cap', 'scarf', 'long'] as const

/** Height of the head's top above the feet. */
export const TALL = 68

/** Feet at 0,0. The same type of agent always wears the same coat. */
export const figure = (p: Person, s: { legA: string; legB: string; bob: string; arm: string }): string => {
  const isLead = p.id === 'main'
  const h = hash(p.id)
  const r = hash(p.role)
  const skin = isLead ? '#f3cfa8' : SKIN[h % SKIN.length]!
  const top = isLead ? C.coral : (COATS[p.role.split(':').pop() ?? ''] ?? TOPS[r % TOPS.length]!)
  const wear = isLead ? 1 : (r >>> 5) % 3
  const cut = isLead ? 'short' : CUTS[(h >>> 7) % CUTS.length]!
  const hair = cut === 'cap' || cut === 'scarf' ? TOPS[(h >>> 11) % TOPS.length]! : isLead ? '#6a4a52' : HAIR[(h >>> 11) % HAIR.length]!
  const hasGlasses = isLead || (h >>> 15) % 3 === 0

  const torso = [
    'M-56-184Q0-198 56-184C66-140 62-80 60-40Q0-26-60-40C-62-80-66-140-56-184Z',
    'M-54-184Q0-198 54-184C70-130 74-70 74-18Q0 0-74-18C-74-70-70-130-54-184Z',
    'M-46-184Q0-196 46-184C62-120 82-60 92-22Q0 4-92-22C-82-60-62-120-46-184Z',
  ][wear]!
  const behind =
    cut === 'long' ? `<path d="M-90-262C-98-362 98-362 90-262L84-140Q0-120-84-140Z" fill="${shade(hair, 0.12)}"/>`
    : cut === 'bob' ? `<path d="M-90-262C-98-362 98-362 90-262L84-198Q0-180-84-198Z" fill="${shade(hair, 0.12)}"/>`
    : cut === 'bun' ? `<ellipse cx="-4" cy="-360" rx="33" ry="29" fill="${hair}"/>`
    : ''
  const front =
    cut === 'bob' || cut === 'long' || cut === 'bun'
      ? `<path d="M-87-256C-93-360 93-360 87-256C72-286 48-306 16-310C-30-304-70-288-87-256Z" fill="${hair}"/>`
    : cut === 'short' ? `<path d="M-83-272C-92-368 92-368 83-272L66-298Q0-324-66-298Z" fill="${hair}"/>`
    : cut === 'cap' ? `<path d="M-83-280C-80-366 80-366 83-280Q0-264-83-280Z" fill="${hair}"/><path d="M0-276Q80-298 134-276Q66-256 0-276Z" fill="${shade(hair, 0.18)}"/>`
    : cut === 'curls' ? [[-71, -270], [71, -270], [-64, -304], [62, -306], [-42, -332], [42, -334], [0, -346]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="25" fill="${hair}"/>`).join('')
    : `<path d="M-91-252C-98-370 98-370 91-252C86-190 48-148 0-146C-48-148-86-190-91-252ZM-60-256A60 58 0 0 0 60-256A60 58 0 0 0-60-256Z" fill-rule="evenodd" fill="${hair}"/>`
  const detail =
    wear === 1 ? `<path d="M10-182V-12" fill="none" stroke-width="7"/><g fill="${C.cream}" stroke-width="5"><circle cx="26" cy="-128" r="6"/><circle cx="26" cy="-92" r="6"/><circle cx="26" cy="-56" r="6"/></g>`
    : wear === 2 ? '' : `<path d="M-18-188Q0-168 18-188" fill="none" stroke-width="7"/>`
  const badge = isLead ? '<path d="M-30-146v36M-48-128h36M-43-141l26 26M-17-141l-26 26" stroke="#fdf8ec" stroke-width="9" fill="none"/>' : ''
  const arm = (side: number): string =>
    `<path d="M${side * 56}-166Q${side * 88}-128 ${side * 80}-82" fill="none" stroke-width="42"/><path d="M${side * 56}-166Q${side * 88}-128 ${side * 80}-82" fill="none" stroke="${top}" stroke-width="27"/><circle cx="${side * 79}" cy="-68" r="14" fill="${skin}"/>`
  const leg = (x: number): string =>
    `<path d="M${x}-46V-12" fill="none" stroke-width="42"/><path d="M${x}-46V-12" fill="none" stroke="${C.navy}" stroke-width="27"/><path d="M${x - 24}-16Q${x - 28} 4 ${x - 24} 5H${x + 26}Q${x + 28}-12 ${x + 6}-18Z" fill="#5a4a4a"/>`

  return (
    `<ellipse cx="5" cy="2" rx="19" ry="7" fill="#2d2a3a" opacity=".15"/>` +
    `<g transform="scale(.2)" stroke="#2d2a3a" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">` +
    `<g ${s.legA}>${leg(-26)}</g><g ${s.legB}>${leg(26)}</g>` +
    `<g ${s.bob}>${behind}${arm(-1)}<path d="${torso}" fill="${top}"/><path d="M16-190L56-184C70-130 70-70 66-30L30-24Z" fill="url(#hatchBig)" stroke="none"/>${detail}${badge}` +
    `<ellipse cx="0" cy="-262" rx="80" ry="76" fill="${skin}"/>` +
    `<g fill="#e8604f" opacity=".34" stroke="none"><ellipse cx="-46" cy="-234" rx="14" ry="9"/><ellipse cx="50" cy="-234" rx="14" ry="9"/></g>` +
    `<g class="blink" fill="#2d2a3a" stroke="none"><ellipse cx="-26" cy="-256" rx="9" ry="11"/><ellipse cx="30" cy="-256" rx="9" ry="11"/></g>` +
    `<path d="M-14-226Q2-208 18-226" fill="none" stroke-width="7"/>${front}` +
    (hasGlasses ? `<g fill="${light(C.glass)}" fill-opacity=".25" stroke-width="7"><circle cx="-26" cy="-256" r="22"/><circle cx="30" cy="-256" r="22"/><path d="M-4-257h12"/></g>` : '') +
    `<g ${s.arm}>${arm(1)}</g></g></g>`
  )
}
