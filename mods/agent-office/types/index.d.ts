/**
 * Somewhere to be. `desk` is a pop-up desk in the focus zone, `lead` the lead's
 * own spot, `visit` beside it, `huddle` one side of a whiteboard.
 */
export type Place =
  | { at: 'door' }
  | { at: 'lead' }
  | { at: 'desk'; seat: number }
  | { at: 'visit'; slot: number }
  | { at: 'huddle'; board: number; side: number }
  | { at: 'lounge'; slot: number }
/** One walk between two places, in epoch milliseconds. */
export type Leg = { t0: number; t1: number; from: Place; to: Place }
export type Person = {
  id: string
  name: string
  role: string
  task: string
  thought: string
  status: 'working' | 'resting' | 'leaving'
  seat: number
  /** Where they are once every planned walk is over. */
  home: Place
  legs: Leg[]
  /** When the last walk or talk planned so far is over. */
  freeAt: number
  goneAt?: number
  parentId?: string
  /** Other names a message can reach this agent by. */
  aliases: string[]
}
export type Talk = {
  from: string
  to: string
  text: string
  t0: number
  t1: number
  isMail: boolean
  /** The whiteboard it happens at; absent at the lead's table and for mail. */
  board?: number
}
/** A pop-up desk: poofs in at `t0` and out at `t1`. */
export type Desk = { seat: number; t0: number; t1?: number }
export type Office = { lead: Person; people: Person[]; talks: Talk[]; desks: Desk[] }

declare module 'claude-code' {
  interface PluginState {
    'agent-office': { office: Shaped<Office> }
  }
}
