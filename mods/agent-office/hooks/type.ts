// Handwriting, drawn letter by letter from outlines.
import { GLYPHS } from './font'
import { esc, INK, n } from './ink'

const isJoiner = (c: string): boolean => /\ufe0f|\u200d/.test(c)
const letter = (c: string): number => {
  const glyph = GLYPHS[c.codePointAt(0)!]
  if (glyph) return glyph[0]
  if (isJoiner(c)) return 0
  return /\p{Extended_Pictographic}/u.test(c) || c > '\u2e80' ? 1250 : 600
}

/** Width at type size 1. */
export const measure = (s: string): number => [...s].reduce((sum, c) => sum + letter(c), 0) / 1000

type Style = { size: number; fill?: string; isBold?: boolean; align?: 'left' | 'middle'; spacing?: number }

/** A line of lettering with its baseline at 0,0 of `transform`. */
export const write = (s: string, transform: string, { size, fill = INK, isBold, align = 'middle', spacing = 0 }: Style): string => {
  const chars = [...s]
  const gap = (spacing * 1000) / size
  const total = measure(s) * 1000 + gap * (chars.length - 1)
  let x = align === 'middle' ? -total / 2 : 0
  let drawn = ''
  // What the hand has no letter for (an emoji, another script) is left to the system.
  let rest = ''
  let restX = 0
  const flush = () => {
    if (rest.trim()) drawn += `<text x="${Math.round(restX)}" y="0" font-size="1000" stroke="none">${esc(rest)}</text>`
    rest = ''
  }
  for (const c of chars) {
    const code = c.codePointAt(0)!
    if (GLYPHS[code]) {
      flush()
      if (c !== ' ') drawn += `<use href="#g${code}" x="${Math.round(x)}"/>`
    } else {
      if (!rest) restX = x
      rest += c
    }
    x += letter(c) + gap
  }
  flush()
  const bold = isBold ? ` stroke="${fill}" stroke-width="30"` : ''
  return `<g transform="${transform} scale(${(size / 1000).toFixed(4)})" fill="${fill}"${bold}>${drawn}</g>`
}

export const at = (x: number, y: number): string => `translate(${n(x)} ${n(y)})`

/** The outlines a drawing uses, for its defs. */
export const lettersIn = (svg: string): string =>
  [...new Set([...svg.matchAll(/#g(\d+)"/g)].map(m => Number(m[1])))]
    .map(code => `<path id="g${code}" d="${GLYPHS[code]![1]}"/>`)
    .join('')
