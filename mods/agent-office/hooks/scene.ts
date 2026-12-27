// The office as one animated SVG. Every walk, bubble and poof is a CSS
// animation started in the past by a negative delay, so a redraw picks up
// mid-step.
import type { Desk, Office, Person, Talk } from '../types'
import { CELL, deskSpot, floorFor, route, spotOf, TEAM, type Floor } from './floor'
import { box, C, INK, iso, light, n, shape, type XY } from './ink'
import { POOF } from './office'
import { figure, TALL } from './people'
import { foreground, isOffice, lamps, outline, room } from './room'
import { behind, over, skyAt, skyCss, skyDefs } from './sky'
import { at, lettersIn, measure, write } from './type'

type Frame = { t: number; css: string }
const MAX = 131072

export const isWideFor = (bodyColumns: number): boolean => bodyColumns >= 76

/** Where someone stands, and whether they can be seen, at each turn of the way. */
const steps = (p: Person, f: Floor): { t: number; x: number; y: number; o: number }[] =>
  p.legs.flatMap(l => {
    const way = route(f, l.from, l.to).map(s => iso(s.x, s.y))
    const lengths = way.map((q, i) => (i === 0 ? 0 : Math.hypot(q.x - way[i - 1]!.x, q.y - way[i - 1]!.y)))
    const total = lengths.reduce((a, b) => a + b, 0) || 1
    let walked = 0
    return way.map((q, i) => {
      walked += lengths[i]!
      const isOut = (i === 0 && l.from.at === 'door') || (i === way.length - 1 && l.to.at === 'door')
      return { t: l.t0 + ((l.t1 - l.t0) * walked) / total, ...q, o: isOut ? 0 : 1 }
    })
  })

const poseOn = (p: Person, t: number, f: Floor): XY => {
  const all = steps(p, f)
  if (all.length === 0) { const s = spotOf(f, p.home); return iso(s.x, s.y) }
  let last = all[0]!
  for (const s of all) {
    if (s.t > t) {
      const k = t <= last.t || s.t === last.t ? 0 : (t - last.t) / (s.t - last.t)
      return { x: last.x + (s.x - last.x) * k, y: last.y + (s.y - last.y) * k }
    }
    last = s
  }
  return { x: last.x, y: last.y }
}
const floorOf = (o: Office, isWide: boolean): Floor =>
  floorFor(isWide, Math.max(0, ...o.people.map(p => p.seat + 1), ...o.desks.map(d => d.seat + 1)))
export const poseAt = (o: Office, p: Person, t: number, isWide: boolean): XY => poseOn(p, t, floorOf(o, isWide))

/** A one-shot animation through absolute times, joined at `now`. */
const track = (name: string, frames: Frame[], now: number): { css: string; style: string } => {
  const first = frames[0]!.t
  const span = Math.max(1, frames[frames.length - 1]!.t - first)
  const body = frames.map(f => `${(((f.t - first) / span) * 100).toFixed(2)}%{${f.css}}`).join('')
  return {
    css: `@keyframes ${name}{${body}}`,
    style: `animation:${name} ${Math.round(span)}ms linear ${Math.round(first - now)}ms both`,
  }
}

const wrap = (text: string, max: number, limit: number): string[] => {
  const lines: string[] = []
  let line = ''
  const words = text.split(' ').flatMap(w => {
    // A long path or command has no spaces to break at.
    const parts: string[] = []
    let part = ''
    for (const c of w) {
      if (measure(part + c) > max) { parts.push(part); part = '' }
      part += c
    }
    return [...parts, part]
  })
  for (const w of words) {
    const joined = line ? `${line} ${w}` : w
    if (measure(joined) <= max) line = joined
    else { lines.push(line); line = w }
  }
  if (line) lines.push(line)
  if (lines.length <= limit) return lines
  const kept = lines.slice(0, limit)
  let end = kept[limit - 1]!
  while (end && measure(`${end}…`) > max) end = [...end].slice(0, -1).join('')
  kept[limit - 1] = `${end}…`
  return kept
}

/** A balloon with hand-drawn sides, its lower edge at `bottom`. */
const balloon = (cx: number, bottom: number, w: number, h: number, fill: string, tail: string): string => {
  const [l, r, t, b, c] = [cx - w / 2, cx + w / 2, bottom - h, bottom, 11]
  const d =
    `M${n(l + c)} ${n(t + 0.6)}Q${n(cx)} ${n(t - 1.6)} ${n(r - c)} ${n(t)}Q${n(r + 0.5)} ${n(t)} ${n(r)} ${n(t + c)}Q${n(r + 1.4)} ${n((t + b) / 2)} ${n(r - 0.4)} ${n(b - c)}` +
    `Q${n(r)} ${n(b)} ${n(r - c)} ${n(b)}${tail}L${n(l + c)} ${n(b + 0.6)}Q${n(l)} ${n(b)} ${n(l)} ${n(b - c)}Q${n(l - 1.3)} ${n((t + b) / 2)} ${n(l + 0.4)} ${n(t + c)}Q${n(l)} ${n(t)} ${n(l + c)} ${n(t + 0.6)}Z`
  return `<path d="${d}" fill="${fill}" transform="translate(1.2 1)"/><path class="k" d="${d}"/>`
}

type View = { left: number; right: number; size: number }

const words = (title: string, lines: string[], cx: number, top: number, size: number, ink: string): string =>
  write(title, at(cx, top + size * 0.95), { size: size * 0.84, fill: ink, isBold: true }) +
  lines.map((l, i) => write(l, at(cx, top + size * (2 + i * 1.02)), { size })).join('')

/** What someone is thinking, over their head; 0,0 is their feet. */
const thought = (p: Person, x: number, v: View): string => {
  const lines = wrap(p.thought, 11, 2)
  const title = wrap(p.name, 12, 1)[0] ?? ''
  const w = Math.max(measure(title) * v.size * 0.86, ...lines.map(l => measure(l) * v.size)) + 24
  const h = v.size * (1.5 + lines.length * 1.02)
  const isMoving = p.legs.length > 0
  const cx = isMoving ? 0 : Math.min(v.right - 6 - w / 2, Math.max(v.left + 6 + w / 2, x)) - x
  const bottom = -TALL - 13
  const fill = p.status === 'resting' ? '#ebe6dc' : C.white
  return (
    `<circle class="k" cx="6" cy="${-TALL - 2}" r="2.2" fill="${fill}"/><circle class="k" cx="10" cy="${-TALL - 8}" r="3.6" fill="${fill}"/>` +
    balloon(cx, bottom, w, h, fill, '') + words(title, lines, cx, bottom - h, v.size, p.id === 'main' ? '#b2553a' : '#3f7d76')
  )
}

type Card = { l: number; r: number; t: number; b: number; t0: number; t1: number }

const speech = (t: Talk, o: Office, f: Floor, v: View, i: number, now: number, cards: Card[]): { css: string; svg: string } => {
  const everyone = [o.lead, ...o.people]
  const a = everyone.find(p => p.id === t.from)
  const b = everyone.find(p => p.id === t.to)
  if (!a || !b) return { css: '', svg: '' }
  const from = poseOn(a, t.t0 + 1, f)
  const to = poseOn(b, t.t0 + 1, f)
  const lines = wrap(t.text, 12, 3)
  const title = wrap(`${a.name} → ${b.name}`, 15, 1)[0] ?? ''
  const w = Math.max(measure(title) * v.size * 0.86, ...lines.map(l => measure(l) * v.size)) + 24
  const h = v.size * (1.5 + lines.length * 1.02)
  const mid = t.isMail ? from.x : (from.x + to.x) / 2
  const cx = Math.min(v.right - 6 - w / 2, Math.max(v.left + 6 + w / 2, mid))
  let bottom = Math.min(from.y, t.isMail ? from.y : to.y) - TALL - 15
  // Two conversations at once: the later card moves up clear of the other.
  for (const c of cards) {
    const isBeside = cx + w / 2 < c.l || cx - w / 2 > c.r || bottom < c.t || bottom - h > c.b
    if (!isBeside && t.t0 < c.t1 && t.t1 > c.t0) bottom = Math.max(-132 + h, c.t - 6)
  }
  cards.push({ l: cx - w / 2, r: cx + w / 2, t: bottom - h, b: bottom, t0: t.t0, t1: t.t1 })
  const tip = Math.min(cx + w / 2 - 20, Math.max(cx - w / 2 + 20, from.x))
  const tail = `L${n(tip + 7)} ${n(bottom)}L${n(from.x)} ${n(Math.min(from.y, to.y) - TALL - 2)}L${n(tip - 6)} ${n(bottom + 0.4)}`
  const show = track(`s${i}`, [
    { t: t.t0, css: 'opacity:0' }, { t: t.t0 + 180, css: 'opacity:1' },
    { t: t.t1 - 200, css: 'opacity:1' }, { t: t.t1, css: 'opacity:0' },
  ], now)
  let css = show.css
  let svg = `<g style="${show.style}">${balloon(cx, bottom, w, h, t.isMail ? light(C.sky, 0.45) : '#ffe9a6', tail)}${words(title, lines, cx, bottom - h, v.size, '#8a5a1c')}</g>`
  if (t.isMail) {
    const path = (k: number): string =>
      `transform:translate(${n(from.x + (to.x - from.x) * k)}px,${n(from.y - 55 + (to.y - from.y) * k - Math.sin(Math.PI * k) * 80)}px)`
    const fly = track(`m${i}`, Array.from({ length: 13 }, (_, k) => ({
      t: t.t0 + ((t.t1 - t.t0) * k) / 12, css: `${path(k / 12)};opacity:${k === 0 || k === 12 ? 0 : 1}`,
    })), now)
    css += fly.css
    svg += `<g style="${fly.style}"><path class="k" d="M-13-2 13-11 4 10-1 2z" fill="${C.white}"/><path class="k" d="M-1 2 13-11"/></g>`
  }
  return { css, svg }
}

/** A desk at 0,0, drawn once and reused: the chair goes behind its owner, the table in front. */
const furniture = (): { back: string; front: string; mark: XY } => {
  const [x, y] = [0, 0]
  const c = iso(x, y)
  const lid = [iso(x - 0.36, y + 0.12, 1.24), iso(x + 0.36, y + 0.12, 1.24), iso(x + 0.36, y + 0.2, 0.8), iso(x - 0.36, y + 0.2, 0.8)]
  const mark = iso(x, y + 0.16, 1.02)
  const mug = iso(x + 0.62, y + 0.12, 0.8)
  return {
    mark,
    back: (
      `<ellipse cx="${n(c.x + 6)}" cy="${n(c.y + 5)}" rx="46" ry="21" fill="#2d2a3a" opacity=".12"/>` +
      [[-0.26, -0.8], [0.26, -0.8], [0.26, -0.3]].map(([a, b]) => {
        const [p, q] = [iso(x + a!, y + b!, 0.4), iso(x + a!, y + b!)]
        return `<path class="k" d="M${n(p.x)} ${n(p.y)}L${n(q.x)} ${n(q.y)}" stroke-width="2.6"/>`
      }).join('') +
      box(x, y - 0.86, 0.45, 0.62, 0.1, 0.72, C.teal, false) + box(x, y - 0.55, 0.38, 0.66, 0.6, 0.1, C.teal, false)
    ),
    front: (
      box(x - 0.76, y + 0.08, 0, 0.1, 0.68, 0.7, C.wood, false) + box(x + 0.76, y + 0.08, 0, 0.1, 0.68, 0.7, C.wood) +
      box(x, y + 0.08, 0.7, 1.75, 0.82, 0.1, C.wood) + shape(lid, C.stone) +
      `<path class="k" fill="${C.coral}" d="M${n(mug.x - 4)} ${n(mug.y - 9)}h8v8q-4 3-8 0z"/>`
    ),
  }
}

const DESK = furniture()
const deskFront = (isOn: boolean): string =>
  `<use href="#table"/><circle ${isOn ? 'class="glow"' : ''} cx="${n(DESK.mark.x)}" cy="${n(DESK.mark.y)}" r="3" stroke="${INK}" stroke-width="1" fill="${isOn ? C.coral : '#9a94a0'}"/>`

const PUFFS = [[-46, -8], [-30, -34], [0, -46], [32, -32], [48, -6], [24, 16], [-24, 16], [0, -14]] as const
const popUp = (d: Desk, i: number, f: Floor, now: number, owner: Person | undefined, v: View): { css: string; back: string; front: string; puff: string } => {
  const s = deskSpot(f, d.seat)
  const c = iso(s.x, s.y)
  const isMoving = now < d.t0 + POOF || d.t1 !== undefined
  let css = ''
  let style = ''
  if (isMoving) {
    const frames: Frame[] = [
      { t: d.t0, css: 'transform:scale(0)' }, { t: d.t0 + 260, css: 'transform:scale(1.14)' },
      { t: d.t0 + 400, css: 'transform:scale(.95)' }, { t: d.t0 + 520, css: 'transform:scale(1)' },
    ]
    if (d.t1 !== undefined) {
      frames.push({ t: d.t1, css: 'transform:scale(1)' }, { t: d.t1 + 130, css: 'transform:scale(1.12)' }, { t: d.t1 + 340, css: 'transform:scale(0)' })
    }
    const pop = track(`d${i}`, frames, now)
    css = pop.css
    style = `style="${pop.style}"`
  }
  const puff = [d.t0, d.t1].flatMap(t => {
    if (t === undefined || now > t + POOF) return []
    return PUFFS.map(([x, y], k) =>
      `<circle class="puff" cx="0" cy="-12" r="${k % 2 ? 13 : 17}" style="--x:${x}px;--y:${y}px;animation-delay:${Math.round(t - now)}ms"/>`)
  })
  const given = owner?.aliases.find(a => a !== owner.name && !a.includes('@'))
  const task = owner ? [given, owner.task].filter(Boolean).join(': ') : ''
  const line = task ? (wrap(task, 13, 1)[0] ?? '') : ''
  const size = v.size * 0.86
  const w = measure(line) * size + 16
  const tag = line
    ? `<path class="k" fill="${C.cream}" d="M${n(-w / 2)} 33L${n(w / 2)} 32L${n(w / 2 - 1)} ${n(36 + size)}L${n(-w / 2 + 1)} ${n(37 + size)}Z"/>${write(line, at(0, 33 + size), { size })}`
    : ''
  const place = `transform="translate(${n(c.x)} ${n(c.y)})"`
  return {
    css,
    back: `<g ${place}><g ${style}><use href="#chair"/></g></g>`,
    front: `<g ${place}><g ${style}>${deskFront(owner?.status === 'working')}${tag}</g></g>`,
    puff: puff.length > 0 ? `<g ${place}>${puff.join('')}</g>` : '',
  }
}

const compose = (o: Office, now: number, isWide: boolean, pixels: number, hasSteps: boolean): string => {
  const f = floorOf(o, isWide)
  const everyone = [o.lead, ...o.people]
  const end = { x: f.focus.x + f.cols * CELL, y: f.focus.y + f.rows * CELL }
  const left = Math.min(iso(0, TEAM.d).x, iso(f.focus.x, end.y).x) - 26
  const right = Math.max(iso(TEAM.w, 0).x, iso(end.x, f.focus.y).x) + 34
  const top = -186
  const bottom = iso(end.x, end.y).y + 58
  const width = right - left
  const height = bottom - top
  const v: View = { left, right, size: isWide ? 15 : 16.5 }

  const css: string[] = []
  const figures: string[] = []
  const clouds: string[] = []
  const phase = -Math.round(now % 600000)

  const desks = o.desks.map((d, i) => popUp(d, i, f, now, o.people.find(p => p.seat === d.seat && d.t1 === undefined), v))
  css.push(...desks.map(d => d.css))

  // Those further back are drawn first.
  const order = everyone.map((p, i) => ({ p, i, y: poseOn(p, now, f).y })).sort((a, b) => a.y - b.y)
  for (const { p, i } of order) {
    const home = spotOf(f, p.home)
    const foot = iso(home.x, home.y)
    const way = steps(p, f)
    let move = `transform="translate(${n(foot.x)} ${n(foot.y)})"`
    const limbs = { legA: '', legB: '', bob: p.status === 'working' ? 'class="type"' : '', arm: '' }
    if (way.length > 1) {
      const walk = track(`w${i}`, way.map(s => ({
        t: s.t, css: `transform:translate(${n(s.x)}px,${n(s.y)}px);opacity:${s.o}`,
      })), now)
      css.push(walk.css)
      move = `style="${walk.style}"`
      if (hasSteps) {
        const beats = p.legs.filter(l => l.t1 > now).flatMap(l => {
          const count = Math.max(2, Math.round((l.t1 - l.t0) / 190))
          return Array.from({ length: count + 1 }, (_, k) => ({
            t: l.t0 + ((l.t1 - l.t0) * k) / count, side: k === 0 || k === count ? 0 : k % 2 ? 1 : -1,
          }))
        })
        const swing = (name: string, of: (side: number) => string, more: string): string => {
          const s = track(name, beats.map(b => ({ t: b.t, css: `transform:${of(b.side)}` })), now)
          css.push(s.css)
          return `style="${s.style};${more}"`
        }
        if (beats.length > 1) {
          limbs.legA = swing(`a${i}`, s => `rotate(${s * 26}deg)`, 'transform-origin:-26px -60px')
          limbs.legB = swing(`b${i}`, s => `rotate(${s * -26}deg)`, 'transform-origin:26px -60px')
          limbs.bob = swing(`c${i}`, s => `translateY(${s === 1 ? -12 : 0}px)`, '')
        }
      }
    }

    // Whoever is speaking points at the board.
    const mine = o.talks.filter(t => t.from === p.id && !t.isMail && t.t1 > now).sort((a, b) => a.t0 - b.t0)
    if (hasSteps && mine.length > 0) {
      const wave = track(`g${i}`, mine.flatMap(t => [
        { t: t.t0, css: 'transform:rotate(0)' }, { t: t.t0 + 300, css: 'transform:rotate(-128deg)' },
        { t: (t.t0 + t.t1) / 2, css: 'transform:rotate(-104deg)' },
        { t: t.t1 - 350, css: 'transform:rotate(-128deg)' }, { t: t.t1, css: 'transform:rotate(0)' },
      ]), now)
      css.push(wave.css)
      limbs.arm = `style="${wave.style};transform-origin:56px -166px"`
    }
    figures.push(`<g ${move}>${figure(p, limbs)}</g>`)

    // A thought waits while its owner is in a conversation, or on the way to one.
    const busy = [
      ...o.talks.filter(t => t.from === p.id || (t.to === p.id && !t.isMail)).map(t => ({ t0: t.t0, t1: t.t1 })),
      ...p.legs.flatMap((l, k) =>
        l.to.at === 'visit' || l.to.at === 'huddle' ? [{ t0: l.t1 - 300, t1: p.legs[k + 1]?.t0 ?? l.t1 + 1 }] : []),
    ].sort((a, b) => a.t0 - b.t0)
    let hush = ''
    if (busy.length > 0) {
      const frames: Frame[] = [{ t: Math.min(now, busy[0]!.t0 - 1), css: 'opacity:1' }]
      let until = 0
      for (const [k, t] of busy.entries()) {
        const next = busy[k + 1]
        if (t.t0 > until) frames.push({ t: t.t0, css: 'opacity:1' }, { t: t.t0 + 1, css: 'opacity:0' })
        until = Math.max(until, t.t1)
        if (!next || next.t0 > until) frames.push({ t: until, css: 'opacity:0' }, { t: until + 150, css: 'opacity:1' })
      }
      const h = track(`h${i}`, frames, now)
      css.push(h.css)
      hush = `style="${h.style}"`
    }
    clouds.push(`<g ${move}><g ${hush}>${thought(p, foot.x, v)}</g></g>`)
  }

  const cards: Card[] = []
  const talks = o.talks.map((t, i) => speech(t, o, f, v, i, now, cards))
  css.push(...talks.map(t => t.css))

  // The lead's own table never leaves.
  const lead = spotOf(f, { at: 'lead' })
  const spot = iso(lead.x, lead.y + 0.75)
  const fixed = (svg: string) => `<g transform="translate(${n(spot.x)} ${n(spot.y)})">${svg}</g>`

  const sky = skyAt(now)
  const page = { left, top, width, height, isWide }
  const here = o.people.filter(p => p.status !== 'leaving').length
  const heading = here === 0 ? 'quiet for now' : `${here} ${here === 1 ? 'agent' : 'agents'} in today`
  const w = Math.max(320, pixels)
  const svg = (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(left)} ${top} ${n(width)} ${n(height)}" width="${w}" height="${Math.round((height * w) / width)}" font-family="'Chalkboard SE','Comic Sans MS',cursive" fill="${INK}">` +
    `<style>` +
    `.k{stroke:${INK};stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}path.k:not([fill]),ellipse.k:not([fill]){fill:none}` +
    `.puff{fill:${C.white};stroke:${INK};stroke-width:1.4;animation:puff ${POOF}ms ease-out both}` +
    `@keyframes puff{0%{opacity:0;transform:translate(0,0) scale(.2)}12%{opacity:1}55%{opacity:1;transform:translate(var(--x),var(--y)) scale(1)}100%{opacity:0;transform:translate(calc(var(--x)*1.35),calc(var(--y)*1.35 - 8px)) scale(.5)}}` +
    `@keyframes type{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}@keyframes glow{0%,100%{opacity:1}50%{opacity:.35}}` +
    `@keyframes blink{0%,96%,100%{opacity:1}98%{opacity:0}}@keyframes nap{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.06)}}` +
    `.type{animation:type .55s ease-in-out ${phase}ms infinite}.glow{animation:glow 1.4s ease-in-out ${phase}ms infinite}` +
    `.blink{animation:blink 4.2s linear ${phase}ms infinite}.nap{animation:nap 3.2s ease-in-out ${phase}ms infinite}` +
    skyCss(phase) +
    `@media(prefers-reduced-motion:reduce){.type,.glow,.blink,.nap,.drift0,.drift1,.star0,.star1{animation:none}}${css.join('')}</style>` +
    `<defs><g id="chair">${DESK.back}</g><g id="table">${DESK.front}</g><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 0V7" stroke="${INK}" stroke-width="1.3" stroke-opacity=".17"/></pattern>` +
    `<pattern id="hatchBig" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 0V20" stroke="${INK}" stroke-width="5" stroke-opacity=".22"/></pattern>` +
    `<pattern id="grid" width="69.3" height="40" patternUnits="userSpaceOnUse"><path d="M0 0L69.3 40M69.3 0L0 40" stroke="#5a505a" stroke-width=".8" stroke-opacity=".07"/></pattern>` +
    `<pattern id="specks" width="61" height="53" patternUnits="userSpaceOnUse"><path d="M5 9h1M23 31h1.500M41 6h1M55 44h1M12 47h1.200M34 19h.8M48 27h1M19 14h.7M37 49h1M58 17h.8" stroke="#6b5636" stroke-width="1.200" stroke-opacity=".17"/></pattern>` +
    skyDefs(sky, outline(left, top, width, height)) + `</defs>` + behind(sky, page) + room(f, sky) + fixed('<use href="#chair"/>') + desks.map(d => d.back).join('') +
    figures.join('') + fixed(deskFront(o.lead.status === 'working')) + desks.map(d => d.front).join('') + foreground(f) + desks.map(d => d.puff).join('') +
    `<rect x="${n(left)}" y="${top}" width="${n(width)}" height="${n(height)}" fill="url(#specks)"/>` +
    over(sky, page, isOffice(f)) + lamps(f, o.desks.filter(d => d.t1 === undefined).map(d => d.seat), sky.lamps) +
    write('Agent office', at(left + 22, top + 42), { size: isWide ? 32 : 28, fill: sky.ink, align: 'left', isBold: true }) +
    write(heading, at(left + 23, top + 63), { size: 16, fill: sky.ink, align: 'left' }) +
    clouds.join('') + talks.map(t => t.svg).join('') + `</svg>`
  )
  return svg.replace('<defs>', () => `<defs>${lettersIn(svg)}`)
}

export const draw = (o: Office, now: number, bodyColumns: number): string => {
  const isWide = isWideFor(bodyColumns)
  const pixels = Math.min(1600, bodyColumns * 8)
  const full = compose(o, now, isWide, pixels, true)
  if (full.length <= MAX) return full
  // A very full office: glide instead of stepping, then settle everyone.
  const plain = compose(o, now, isWide, pixels, false)
  if (plain.length <= MAX) return plain
  const calm = (count: number): Office => ({
    ...o, talks: [], lead: { ...o.lead, legs: [] },
    people: o.people.slice(0, count).map(p => ({ ...p, legs: [] })),
    desks: o.desks.filter(d => d.t1 === undefined && o.people.slice(0, count).some(p => p.seat === d.seat)),
  })
  for (const count of [24, 16, 10]) {
    const svg = compose(calm(count), now, isWide, pixels, false)
    if (svg.length <= MAX) return svg
  }
  return compose(calm(0), now, isWide, pixels, false)
}
