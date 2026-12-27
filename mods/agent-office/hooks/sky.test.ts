import { expect, test } from 'claude-code/testing'
import { EMPTY } from './office'
import { draw } from './scene'
import { skyAt } from './sky'

const at = (h: number, m = 0): number => new Date(2026, 5, 15, h, m).getTime()

test('the sun is up by day and the lamps burn at night', () => {
  expect(skyAt(at(12)).isDay).toBe(true)
  expect(skyAt(at(12)).lamps).toBe(0)
  expect(skyAt(at(23)).isDay).toBe(false)
  expect(skyAt(at(23)).lamps).toBe(1)
  expect(skyAt(at(2)).along > skyAt(at(23)).along).toBe(true)
})

test('every quarter of an hour draws a whole picture the app accepts', () => {
  for (let m = 0; m < 24 * 60; m += 15) {
    const svg = draw(EMPTY, at(0, m), m % 2 ? 55 : 110)
    expect(/NaN|undefined|Infinity|data:|@font-face|<image/.test(svg)).toBe(false)
    const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map(x => x[1]))
    expect([...svg.matchAll(/(?:href="|url\()#([^")]+)/g)].every(x => ids.has(x[1]))).toBe(true)
  }
})
