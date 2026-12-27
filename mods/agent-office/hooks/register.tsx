import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Office } from '../types'
import { arrive, EMPTY, find, finish, horizon, LEAD, resolve, talk, think, tidy } from './office'
import { draw } from './scene'
import { clip, describe, gist } from './words'

const PANE = 'agent-office'
const TITLE = 'Agent office'
const office = atom({ plugin: 'agent-office', key: 'office' } as const, EMPTY, { shape: 'office-3' })

type Dollar = EngineInterface
type Step = (o: Office, now: number) => Office

let timer = 0
let isShown = false
let calls = 0
/** The last tool call of each loop, so an older one cannot clear its thought. */
const latest = new Map<string, number>()

// Watching must never cost the session anything, so a failure here is dropped.
async function change($: Dollar, step: Step): Promise<void> {
  try {
    const now = await $.clock.now()
    const next = await update($, office, o => step(o, now))
    const mine = ++timer
    const wait = horizon(next) - now
    if (wait > 0) {
      $.clock.after(wait + 100, () => {
        if (mine === timer) void change($, tidy)
      })
    }
  } catch {
    // The office misses one move.
  }
}

/** Opens the pane once by itself: a person who closes it is left in peace. */
async function show($: Dollar): Promise<void> {
  if (isShown) return
  isShown = true
  try {
    isShown = (await $.ui.open({ id: PANE, title: TITLE })).isPlaced
  } catch {
    // Nothing draws yet: the app's attaching asks again.
    isShown = false
  }
}

/** Seats an agent the office has not met, if the session lists it. */
async function meet($: Dollar, id: string): Promise<void> {
  try {
    const known = find(await read($, office), id)
    if (known && known.status !== 'leaving') return
    const info = (await $.agent.list()).find(a => a.id === id)
    if (!info) return
    await change($, (o, now) =>
      arrive(o, now, {
        id, role: info.type, task: info.description, name: info.name,
        parentId: info.parentId, teammateId: info.teammateId,
      }),
    )
  } catch {
    // Not listed: one of the engine's own loops.
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'office',
      description: 'Open the agent office ("/office demo" plays a sample day)',
    })
    // Nobody may move for hours, and the sun still does.
    $.clock.every(5 * 60_000, () => $.ui.invalidate('ui.render'))
    void show($)
    void (async () => {
      for (const a of await $.agent.list()) {
        if (a.status === 'running' || a.status === 'waiting' || a.status === 'idle') await meet($, a.id)
      }
    })().catch(() => undefined)

    return next(e)
  })

  on('session.attach', async ($, e, next) => {
    const attached = await next(e)
    void show($)
    return attached
  })

  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') await change($, () => EMPTY)
    return next(e)
  })

  on('command.run', { command: 'office' }, async ($, e) => {
    await $.ui.open({ id: PANE, title: TITLE })
    if (e.args.trim() !== 'demo') return { text: 'The office is open.' }

    for (const [delay, step] of DEMO) $.clock.after(delay, () => void change($, step))
    return { text: 'Playing a sample day at the office. These agents are pretend and use no tokens.' }
  })

  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    const id = started.agentId
    if (id !== undefined) {
      await change($, (o, now) =>
        arrive(o, now, {
          id, role: e.subagentType, task: e.description || gist(e.prompt), name: e.name,
          parentId: e.parentAgentId, teammateId: started.teammateId,
        }),
      )
    }
    return started
  })

  on('turn.start', async ($, e, next) => {
    const id = e.agentId ?? LEAD
    if (e.agentId !== undefined) await meet($, e.agentId)
    await change($, (o, now) => think(o, now, id, e.agentId ? '📋 Reading the brief' : '🤔 Thinking it over'))
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const id = e.agentId ?? LEAD
    const call = ++calls
    latest.set(id, call)
    if (e.agentId !== undefined) await meet($, e.agentId)
    const doing = describe(e.tool, e as unknown as Record<string, unknown>)
    await change($, (o, now) => think(o, now, id, doing))
    const ran = await next(e)
    // Leave a quick call up long enough to read.
    $.clock.after(2500, () => {
      if (latest.get(id) !== call) return
      void change($, (o, now) => (find(o, id)?.thought === doing ? think(o, now, id, '🤔 Thinking it over') : o))
    })
    return ran
  })

  on('session.send', async ($, e, next) => {
    const sent = await next(e)
    if (sent.isDelivered) {
      await change($, (o, now) => {
        const to = resolve(o, e.to)
        return to ? talk(o, now, e.agentId ?? LEAD, to.id, gist(e.text)) : o
      })
    }
    return sent
  })

  on('turn.complete', async ($, e, next) => {
    const id = e.agentId
    latest.delete(id ?? LEAD)
    if (id === undefined) {
      await change($, (o, now) => think(o, now, LEAD, '☕ Waiting for you', 'resting'))
      return next(e)
    }
    let isStaying = false
    try {
      const info = (await $.agent.list()).find(a => a.id === id)
      isStaying = info?.kind === 'in_process_teammate' || info?.status === 'waiting' || info?.status === 'idle'
    } catch {
      // Not listed: it goes home.
    }
    const report =
      e.reason === 'answer' ? gist(e.answer) || 'Done!'
      : e.reason === 'aborted' ? 'I was asked to stop.'
      : 'I hit a problem and had to stop.'
    await change($, (o, now) =>
      isStaying ? think(o, now, id, '☕ Waiting for the team', 'resting') : finish(o, now, id, report),
    )
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const o = await read($, office)
    const count = o.people.filter(p => p.status !== 'leaving').length
    const summary = count === 0 ? 'No agents in the office yet.' : `${count} ${count === 1 ? 'agent' : 'agents'} in the office`

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      return (
        <Box flexDirection="column">
          <Text bold>{summary}</Text>
          {[o.lead, ...o.people].map(p => (
            <Text dimColor={p.status !== 'working'}>{`${p.name}${p.task ? ` (${p.task})` : ''}: ${p.thought}`}</Text>
          ))}
          {o.talks.map(t => (
            <Text color="warning">{`${find(o, t.from)?.name ?? '?'} → ${find(o, t.to)?.name ?? '?'}: ${t.text}`}</Text>
          ))}
        </Box>
      )
    }

    const { Box, Svg } = $.ui.resolve(e)
    const now = await $.clock.now()
    const alt = `${summary}. ${[o.lead, ...o.people].map(p => `${p.name}${p.task ? ` (${p.task})` : ''}: ${p.thought}`).join('. ')}`
    return (
      <Box flexDirection="column" gap={1}>
        <Svg source={draw(o, now, e.props.bodyColumns)} alt={clip(alt, 900)} />
      </Box>
    )
  })
}

const DEMO: [number, Step][] = [
  [0, (o, t) => arrive(o, t, { id: 'demo-1', role: 'Explore', task: 'Find the slowest page' })],
  [1500, (o, t) => arrive(o, t, { id: 'demo-2', role: 'Plan', task: 'Plan the launch week' })],
  [3000, (o, t) => arrive(o, t, { id: 'demo-3', role: 'general-purpose', task: 'Draft the launch post' })],
  [4500, (o, t) => arrive(o, t, { id: 'demo-4', role: 'code-reviewer', task: 'Check the checkout code' })],
  [9000, (o, t) => think(o, t, 'demo-1', '🔍 Searching for "loadTime"')],
  [11500, (o, t) => think(o, t, 'demo-2', '✍️ Writing launch-plan.md')],
  [14500, (o, t) => think(o, t, 'demo-3', '🌐 Looking up "best launch posts"')],
  [17500, (o, t) => talk(o, t, 'demo-1', 'demo-3', 'The pricing page is the slow one. Leave it out of the post for now.')],
  [18000, (o, t) => think(o, t, 'demo-4', '📖 Reading checkout.ts')],
  [19000, (o, t) => talk(o, t, 'demo-3', 'demo-1', 'Will do. Is it fixed by Tuesday?')],
  [20500, (o, t) => talk(o, t, 'demo-4', 'demo-2', 'Checkout needs one more day of testing.')],
  [31000, (o, t) => think(o, t, 'demo-4', '☕ Waiting for the team', 'resting')],
  [33000, (o, t) => finish(o, t, 'demo-1', 'Found it: the pricing page loads 4 MB of images.')],
  [38000, (o, t) => think(o, t, 'demo-4', '💻 Running the tests')],
  [39000, (o, t) => finish(o, t, 'demo-3', 'The launch post is ready for you to read.')],
  [46000, (o, t) => finish(o, t, 'demo-2', 'Launch week is planned, day by day.')],
  [50000, (o, t) => finish(o, t, 'demo-4', 'All tests pass. Checkout is good to go.')],
]
