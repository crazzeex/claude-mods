// The office's rules: who sits where, who walks to whom, and when. Pure: each
// function takes the office and the time and returns the next office.
import type { Desk, Leg, Office, Person, Place, Talk } from '../types'
import { BOARDS, LOUNGE, walkTime } from './floor'

export const LEAD = 'main'
const BRIEF = 2600
const CHAT = 3600
/** Past this wait for a busy teammate, send a paper plane instead of queueing. */
const PATIENCE = 9000
/** How long a desk takes to poof in or out. */
export const POOF = 700

/** The agent type as a title: "superpowers:code-reviewer" is "Code reviewer". */
export const titleOf = (role: string): string => {
  const words = (role.split(':').pop() ?? role).replace(/[-_]+/g, ' ').trim() || 'agent'
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** The title, numbered when that type is already in the office. */
const titled = (o: Office, id: string, role: string, given?: string): string => {
  // A teammate has no type of its own, so its given name says who it is.
  const title = role === 'teammate' && given ? given : titleOf(role)
  const used = new Set(o.people.filter(p => p.id !== id).map(p => p.name))
  if (!used.has(title)) return title
  let k = 2
  while (used.has(`${title} ${k}`)) k++
  return `${title} ${k}`
}

export type Arrival = {
  id: string
  role?: string
  task?: string
  name?: string
  parentId?: string
  teammateId?: string
}

export const EMPTY: Office = {
  lead: {
    id: LEAD, name: 'Claude', role: 'Team lead', task: '', thought: 'Waiting for you',
    status: 'resting', seat: -1, home: { at: 'lead' }, legs: [], freeAt: 0, aliases: ['main', 'team-lead'],
  },
  people: [],
  talks: [],
  desks: [],
}

export const find = (o: Office, id?: string): Person | undefined =>
  id === undefined || id === LEAD ? o.lead : o.people.find(p => p.id === id)

/** Whoever a message's `to` names, or nobody in this office. */
export const resolve = (o: Office, to: string): Person | undefined =>
  [o.lead, ...o.people].find(p => p.id === to || p.aliases.includes(to))

const put = (o: Office, person: Person): Office =>
  person.id === LEAD
    ? { ...o, lead: person }
    : { ...o, people: o.people.map(p => (p.id === person.id ? person : p)) }

const DOOR: Place = { at: 'door' }
const deskOf = (p: Person): Place => ({ at: 'desk', seat: p.seat })
const leg = (t0: number, from: Place, to: Place): Leg => ({ t0, t1: t0 + walkTime(from, to), from, to })
const lastPlace = (p: Person): Place => p.legs[p.legs.length - 1]?.to ?? p.home

/** The desk poofs in just as its owner gets there. */
const popIn = (desks: Desk[], seat: number, arrival: number): Desk[] => [...desks, { seat, t0: arrival - 350 }]
const popOut = (desks: Desk[], seat: number, t1: number): Desk[] =>
  desks.map(d => (d.seat === seat && d.t1 === undefined ? { ...d, t1: Math.max(t1, d.t0 + POOF) } : d))

const firstFree = (taken: number[], count: number): number => {
  for (let i = 0; i < count; i++) if (!taken.includes(i)) return i
  return taken.length % count
}

/** A place in line beside the lead's table, clear of anyone still there at `t`. */
const lineUp = (o: Office, t: number): Place => {
  const taken = o.people.flatMap(p =>
    p.legs.flatMap((l, i) => (l.to.at === 'visit' && (p.legs[i + 1]?.t0 ?? Infinity) > t ? [l.to.slot] : [])),
  )
  return { at: 'visit', slot: firstFree(taken, 3) }
}

/** Drops what is over: finished talks and walks, people who went home, old desks. */
export const tidy = (o: Office, now: number): Office => {
  const rest = (p: Person): Person => (p.legs.length > 0 && p.freeAt <= now ? { ...p, legs: [] } : p)
  const people = o.people.filter(p => p.goneAt === undefined || p.goneAt > now)
  const talks = o.talks.filter(t => t.t1 > now)
  const desks = o.desks.filter(d => d.t1 === undefined || d.t1 + POOF > now)
  const isSame =
    people.length === o.people.length &&
    talks.length === o.talks.length &&
    desks.length === o.desks.length &&
    [o.lead, ...people].every(p => rest(p) === p)
  return isSame ? o : { lead: rest(o.lead), people: people.map(rest), talks, desks }
}

/** When the last thing under way ends. */
export const horizon = (o: Office): number =>
  Math.max(
    0,
    ...[o.lead, ...o.people].map(p => p.freeAt),
    ...o.talks.map(t => t.t1),
    ...o.desks.map(d => (d.t1 ?? d.t0) + POOF),
  )

/** Walks someone to their own desk, which appears for them. */
const settle = (o: Office, p: Person, from: Place, at: number): Office => {
  const way = leg(at, from, deskOf(p))
  return {
    ...put(o, { ...p, legs: [...p.legs, way], home: deskOf(p), freeAt: way.t1 }),
    desks: popIn(o.desks, p.seat, way.t1),
  }
}

export const arrive = (before: Office, now: number, who: Arrival): Office => {
  const o = tidy(before, now)
  const known = o.people.find(p => p.id === who.id)
  const aliases = [who.name, who.teammateId].filter((x): x is string => !!x)

  if (known) {
    const merged: Person = {
      ...known,
      name: who.role && who.role !== known.role ? titled(o, who.id, who.role, who.name) : known.name,
      role: who.role ?? known.role,
      task: who.task || known.task,
      parentId: who.parentId ?? known.parentId,
      aliases: [...new Set([...known.aliases, ...aliases])],
    }
    if (known.status !== 'leaving') return put(o, merged)
    // Woken again on the way out: turn round at the door.
    const back: Person = { ...merged, status: 'working', thought: 'Back for more', goneAt: undefined }
    return settle(o, back, DOOR, Math.max(now, known.freeAt))
  }

  const seats = new Set([...o.people.map(p => p.seat), ...o.desks.map(d => d.seat)])
  let seat = 0
  while (seats.has(seat)) seat++
  const person: Person = {
    id: who.id, name: titled(o, who.id, who.role ?? 'agent', who.name), role: who.role ?? 'agent',
    task: who.task ?? '', thought: 'Getting started', status: 'working', seat,
    home: { at: 'desk', seat }, legs: [], freeAt: now, aliases,
    ...(who.parentId === undefined ? {} : { parentId: who.parentId }),
  }
  const seated: Office = { ...o, people: [...o.people, person] }

  // The lead hands out the work; an agent's own helper hears it from the lead too.
  const spot = lineUp(o, now)
  const inward = leg(now, DOOR, spot)
  const talkAt = Math.max(inward.t1, o.lead.freeAt)
  if (!person.task || talkAt - now > PATIENCE) return settle(seated, person, DOOR, now)
  const t1 = talkAt + BRIEF
  const briefed = put(
    { ...seated, talks: [...o.talks, { from: LEAD, to: person.id, text: person.task, t0: talkAt, t1, isMail: false }] },
    { ...o.lead, freeAt: t1 },
  )
  return settle(briefed, { ...person, legs: [inward] }, spot, t1)
}

const mail = (o: Office, now: number, from: string, to: string, text: string): Office => ({
  ...o,
  talks: [...o.talks, { from, to, text, t0: now, t1: now + CHAT, isMail: true }],
})

/** Two people already together carry on, and head back that much later. */
const carryOn = (o: Office, now: number, a: Person, b: Person, text: string): Office | undefined => {
  const last = o.talks
    .filter(t => !t.isMail && [t.from, t.to].includes(a.id) && [t.from, t.to].includes(b.id))
    .sort((x, y) => y.t1 - x.t1)[0]
  if (!last || last.t1 <= now || last.t1 - now > PATIENCE) return undefined
  const agents = [a, b].filter(p => p.id !== LEAD)
  if (agents.some(p => p.legs[p.legs.length - 1]?.t0 !== last.t1)) return undefined
  if (agents.length === 1 && o.lead.freeAt !== last.t1) return undefined
  const wait = CHAT + 150
  let next: Office = {
    ...o,
    talks: [...o.talks, { ...last, from: a.id, to: b.id, text, t0: last.t1 + 150, t1: last.t1 + wait }],
  }
  // A desk about to appear for one of them waits too.
  const seats = agents.filter(p => p.legs[p.legs.length - 1]?.to.at === 'desk').map(p => p.seat)
  next = {
    ...next,
    desks: next.desks.map(d =>
      seats.includes(d.seat) && d.t1 === undefined && d.t0 > last.t1 ? { ...d, t0: d.t0 + wait } : d),
  }
  for (const p of [a, b]) {
    const legs = p.legs.map((l, i) => (i === p.legs.length - 1 ? { ...l, t0: l.t0 + wait, t1: l.t1 + wait } : l))
    next = put(next, { ...p, legs, freeAt: p.freeAt + wait, ...(p.goneAt === undefined ? {} : { goneAt: p.goneAt + wait }) })
  }
  return next
}

/** One agent tells another something: at a whiteboard, or at the lead's table. */
export const talk = (before: Office, now: number, fromId: string, toId: string, text: string): Office => {
  const o = tidy(before, now)
  const a = find(o, fromId)
  const b = find(o, toId)
  if (!a || !b || a.id === b.id) return o
  if (a.status === 'leaving' || b.status === 'leaving') return mail(o, now, a.id, b.id, text)
  const more = carryOn(o, now, a, b, text)
  if (more) return more

  const visitor = a.id === LEAD ? b : b.id === LEAD ? a : undefined
  if (visitor) {
    const spot = lineUp(o, Math.max(now, visitor.freeAt))
    const from = lastPlace(visitor)
    const there = leg(Math.max(now, visitor.freeAt), from, spot)
    const t0 = Math.max(there.t1, o.lead.freeAt)
    if (t0 - now > PATIENCE) return mail(o, now, a.id, b.id, text)
    const t1 = t0 + CHAT
    const back = leg(t1, spot, from)
    const next = put(
      put(o, { ...visitor, legs: [...visitor.legs, there, back], freeAt: back.t1 }),
      { ...o.lead, freeAt: t1 },
    )
    return { ...next, talks: [...o.talks, { from: a.id, to: b.id, text, t0, t1, isMail: false }] }
  }

  const start = Math.max(now, a.freeAt, b.freeAt)
  const busy = o.talks.flatMap(t => (t.board !== undefined && t.t1 + 1200 > start ? [t.board] : []))
  const board = [0, 2, 1].filter(k => k < BOARDS).find(k => !busy.includes(k))
  if (board === undefined || start - now > PATIENCE) return mail(o, now, a.id, b.id, text)
  const spots: [Place, Place] = [{ at: 'huddle', board, side: 0 }, { at: 'huddle', board, side: 1 }]
  const homes: [Place, Place] = [lastPlace(a), lastPlace(b)]
  // They set off together, the second a step behind.
  const goA = leg(start, homes[0], spots[0])
  const goB = leg(start + 350, homes[1], spots[1])
  const t0 = Math.max(goA.t1, goB.t1)
  const t1 = t0 + CHAT
  const backA = leg(t1, spots[0], homes[0])
  const backB = leg(t1, spots[1], homes[1])
  const next = put(
    put(o, { ...a, legs: [...a.legs, goA, backA], freeAt: backA.t1 }),
    { ...b, legs: [...b.legs, goB, backB], freeAt: backB.t1 },
  )
  return { ...next, talks: [...o.talks, { from: a.id, to: b.id, text, t0, t1, isMail: false, board }] }
}

/** The agent is done: its desk goes, it reports to the lead, then it goes home. */
export const finish = (before: Office, now: number, id: string, report: string): Office => {
  const o = tidy(before, now)
  const a = o.people.find(p => p.id === id)
  if (!a || a.status === 'leaving') return o
  const parent = o.people.find(p => p.id === a.parentId && p.status !== 'leaving')
  const start = Math.max(now, a.freeAt)
  const from = lastPlace(a)
  const spot = lineUp(o, start)
  const there = leg(start, from, spot)
  const t0 = Math.max(there.t1, o.lead.freeAt)
  const done: Person = { ...a, status: 'leaving', thought: 'All done!', home: DOOR }
  const cleared: Office = { ...o, desks: popOut(o.desks, a.seat, start + 250) }
  // A helper answers the agent that sent it; the lead's own agents report in person.
  if (parent || t0 - start > PATIENCE) {
    const out = leg(start, from, DOOR)
    const next = put(cleared, { ...done, legs: [...a.legs, out], freeAt: out.t1, goneAt: out.t1 })
    return mail(next, now, a.id, parent?.id ?? LEAD, report)
  }
  const t1 = t0 + CHAT
  const out = leg(t1, spot, DOOR)
  const next = put(
    put(cleared, { ...done, legs: [...a.legs, there, out], freeAt: out.t1, goneAt: out.t1 }),
    { ...o.lead, freeAt: t1 },
  )
  return { ...next, talks: [...o.talks, { from: a.id, to: LEAD, text: report, t0, t1, isMail: false }] }
}

export const think = (
  before: Office, now: number, id: string, thought: string, status: 'working' | 'resting' = 'working',
): Office => {
  const o = tidy(before, now)
  const p = find(o, id)
  if (!p || p.status === 'leaving' || (p.thought === thought && p.status === status)) return o
  const next: Person = { ...p, thought, status }
  if (p.id === LEAD || p.status === status) return put(o, next)
  const start = Math.max(now, p.freeAt)
  const from = lastPlace(p)
  if (status === 'working') return settle(o, next, from, start)
  // Nothing to do alone: the desk goes and its owner waits in the lounge.
  const taken = o.people.flatMap(x => (x.home.at === 'lounge' ? [x.home.slot] : []))
  const sofa: Place = { at: 'lounge', slot: firstFree(taken, LOUNGE) }
  const way = leg(start, from, sofa)
  return {
    ...put(o, { ...next, legs: [...p.legs, way], home: sofa, freeAt: way.t1 }),
    desks: popOut(o.desks, p.seat, start + 250),
  }
}
