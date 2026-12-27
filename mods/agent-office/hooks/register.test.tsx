import { expect, mock, test } from 'claude-code/testing'

const PANE = {
  plugin: 'agent-office', component: 'Pane', requestId: 'agent-office',
  props: {
    title: 'Agent office', isFocused: false, bodyColumns: 100, placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 }, view: {},
  },
} as const

test('a spawn, its work, a message and its end all reach the office', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000_000 })
  let count = 0
  on('command.register', () => ({ value: { command: 'office' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('agent.spawn', () => ({ model: 'm', agentId: `agent-${++count}` }))
  on('tool.call', () => ({ result: {} }))
  on('session.send', () => ({ isDelivered: true }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const base = {
    prompt: 'p', provider: { plugin: 'engine', tier: 'core' }, parentModel: 'm',
    background: true, fork: false, subagentType: 'Explore', tool_use_id: 't',
  } as const
  await $.agent.spawn({ ...base, description: 'Map the code', name: 'scout' })
  await $.agent.spawn({ ...base, description: 'Write the docs', name: 'writer' })
  await clock.advance(30_000)
  await $.tool.call({ tool: 'Read', file_path: '/x/app.ts', agentId: 'agent-1' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const has = async (text: RegExp) => (await ui.find({ type: 'Text', text })) !== undefined
  expect(await has(/Explore \(Map the code\): 📖 Reading app.ts/)).toBe(true)

  await $.session.send({ to: 'writer', text: 'Use my notes', origin: { kind: 'model' }, agentId: 'agent-1' })
  expect(await has(/Explore → Explore 2: Use my notes/)).toBe(true)
  await clock.advance(30_000)

  await $.turn.complete({
    answer: 'Mapped it all', durationMs: 1, isAborted: false, turnId: 'x', agentId: 'agent-1', reason: 'answer',
  })
  expect(await has(/Explore → Claude: Mapped it all/)).toBe(true)
  await clock.advance(30_000)
  expect(await has(/Map the code/)).toBe(false)
  expect(await has(/Write the docs/)).toBe(true)
  await ui.unmount()
})

test('the office is drawn on each app', async ($, on) => {
  mock.clock(on, { now: 1_000_000 })
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Svg' })).toBeDefined()
    await ui.unmount()
  }
})
