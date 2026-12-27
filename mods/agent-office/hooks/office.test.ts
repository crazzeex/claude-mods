import { describe, expect, mock, test } from 'claude-code/testing'

import type { Office } from '../types'
import { BOARDS, floorFor, route, spotOf } from './floor'
import { arrive, EMPTY, finish, horizon, talk, think, tidy } from './office'
import { draw, poseAt } from './scene'
import { describe as words, gist } from './words'

const joined = (ids: string[], now = 0): Office =>
  ids.reduce((o, id) => arrive(o, now, { id, task: `Task ${id}`, role: 'Explore' }), EMPTY)

describe('the office', () => {
  test('an agent comes in at the door, is briefed by the lead and sits down', () => {
    const o = joined(['a'])
    const a = o.people[0]!
    expect(a.legs[0]!.from).toEqual({ at: 'door' })
    expect(a.home).toEqual({ at: 'desk', seat: 0 })
    expect(o.talks[0]!.from).toBe('main')
    expect(o.talks[0]!.text).toBe('Task a')
    const settled = tidy(o, horizon(o))
    expect(settled.people[0]!.legs.length).toBe(0)
    expect(settled.talks.length).toBe(0)
  })

  test('everyone gets a seat of their own, and a freed one is used again', () => {
    let o = joined(['a', 'b', 'c'])
    expect(o.people.map(p => p.seat)).toEqual([0, 1, 2])
    o = tidy(o, 900000)
    o = finish(o, 900000, 'b', 'Done')
    o = arrive(o, 990000, { id: 'd', task: 'x' })
    expect(o.people.map(p => [p.id, p.seat])).toEqual([['a', 0], ['c', 2], ['d', 1]])
  })

  test('an agent is named by its type, numbered when there are several', () => {
    let o = joined(['a', 'b'])
    o = arrive(o, 0, { id: 'c', role: 'superpowers:code-reviewer', name: 'checker' })
    o = arrive(o, 0, { id: 'd', role: 'teammate', name: 'scout' })
    expect(o.people.map(p => p.name)).toEqual(['Explore', 'Explore 2', 'Code reviewer', 'scout'])
  })

  test('agents meet at a whiteboard, each pair at its own, then by paper plane', () => {
    let o = tidy(joined(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']), 900000)
    const now = 900000
    o = talk(o, now, 'a', 'b', 'Hi')
    o = talk(o, now, 'c', 'd', 'Hi')
    o = talk(o, now, 'e', 'f', 'Hi')
    o = talk(o, now, 'g', 'h', 'Hi')
    expect(new Set(o.talks.slice(0, 3).map(t => t.board)).size).toBe(BOARDS)
    expect(o.talks[3]!.isMail).toBe(true)
    const [a, b] = [o.people[0]!, o.people[1]!]
    const at = o.talks[0]!.t0
    const gap = Math.abs(poseAt(o, a, at, true).x - poseAt(o, b, at, true).x)
    expect(gap > 40 && gap < 90).toBe(true)
  })

  test('a reply carries on at the same board', () => {
    let o = tidy(joined(['a', 'b']), 900000)
    o = talk(o, 900000, 'a', 'b', 'Question')
    o = talk(o, 902000, 'b', 'a', 'Answer')
    expect(o.talks[1]!.board).toBe(o.talks[0]!.board)
    expect(o.talks[1]!.t0 > o.talks[0]!.t1).toBe(true)
    expect(o.people.every(p => p.legs.length === 2 && p.legs[1]!.t0 === o.talks[1]!.t1)).toBe(true)
  })

  test('a desk poofs in for solo work, out for a wait or the way home', () => {
    let o = joined(['a'])
    const sits = o.people[0]!.legs[1]!.t1
    expect(o.desks[0]!.t0 > sits - 1000 && o.desks[0]!.t0 < sits).toBe(true)
    o = think(o, 900000, 'a', 'Waiting', 'resting')
    expect(o.desks[0]!.t1 !== undefined).toBe(true)
    expect(o.people[0]!.home.at).toBe('lounge')
    o = tidy(o, 950000)
    expect(o.desks).toEqual([])
    o = think(o, 950000, 'a', 'Working')
    expect(o.desks.length).toBe(1)
    o = finish(tidy(o, 990000), 990000, 'a', 'Done')
    expect(o.desks[0]!.t1 !== undefined).toBe(true)
    expect(tidy(o, horizon(o) + 1)).toEqual({ ...EMPTY, lead: { ...EMPTY.lead, freeAt: o.lead.freeAt } })
  })

  test('every seat has its own spot, and a way there from the door', () => {
    for (const isWide of [true, false]) {
      const f = floorFor(isWide, 40)
      const spots = Array.from({ length: 40 }, (_, seat) => spotOf(f, { at: 'desk', seat }))
      expect(new Set(spots.map(s => `${s.x},${s.y}`)).size).toBe(40)
      const last = f.focus.x + f.cols * 4.9
      expect(spots.every(s => s.x < last && s.y < f.focus.y + f.rows * 4.9)).toBe(true)
      expect(route(f, { at: 'door' }, { at: 'desk', seat: 39 }).length > 5).toBe(true)
    }
  })

  test('an agent woken on its way out comes back to its seat', () => {
    let o = finish(tidy(joined(['a']), 900000), 900000, 'a', 'Done')
    o = arrive(o, 901000, { id: 'a' })
    o = tidy(o, 990000)
    expect(o.people.map(p => [p.status, p.seat])).toEqual([['working', 0]])
  })

  test('the picture stays within the size a surface takes, and is escaped', () => {
    const o = think(joined(Array.from({ length: 60 }, (_, i) => `x${i}`)), 0, 'x1', '<script>&"')
    for (const columns of [30, 80, 160]) {
      const svg = draw(o, 500, columns)
      expect(svg.length <= 131072).toBe(true)
      expect(svg.includes('<script>')).toBe(false)
      expect(/NaN|undefined|Infinity/.test(svg)).toBe(false)
      // The desktop app shows the alt text in place of a picture holding any of these.
      expect(/data:|@font-face|@import|<image|foreignObject|<script/i.test(svg)).toBe(false)
      const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map(m => m[1]))
      expect([...svg.matchAll(/(?:href="|url\()#([^")]+)/g)].every(m => ids.has(m[1]))).toBe(true)
    }
  })

  test('work is told in plain words', () => {
    expect(words('Read', { file_path: '/a/b/c.ts' })).toBe('📖 Reading c.ts')
    expect(words('mcp__x__list_posts', {})).toBe('🔧 list posts')
    expect(gist('## **Result**\n\nmore')).toBe('Result')
  })
})
