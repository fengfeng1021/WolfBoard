import type { GameEvent, GameState, Role } from '../../types'
import { createGameState, makeEvent, DEFAULT_RULES } from '../factory'

// Deterministic PRNG so the benchmark is reproducible.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ROLE_BAG: Role[] = [
  'werewolf',
  'werewolf',
  'werewolf',
  'seer',
  'witch',
  'hunter',
  'villager',
  'villager',
  'villager',
]

export interface SimGame {
  seed: number
  me: number
  myRole: Role
  partners: number[]
  truth: Map<number, Role>
  events: GameEvent[]
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const pick = <T>(arr: T[], rng: () => number): T => arr[Math.floor(rng() * arr.length)]

/** Generate a plausible, internally-consistent 9-player game + event log. */
export function genGame(seed: number): SimGame {
  const rng = mulberry32((seed * 2654435761) >>> 0)
  const assign = shuffle(ROLE_BAG, rng)
  const truth = new Map<number, Role>()
  for (let i = 1; i <= 9; i++) truth.set(i, assign[i - 1])

  const wolves = [...truth].filter(([, r]) => r === 'werewolf').map(([i]) => i)
  const seer = [...truth].find(([, r]) => r === 'seer')![0]
  const me = 1 + Math.floor(rng() * 9)
  const myRole = truth.get(me)!
  const partners = myRole === 'werewolf' ? wolves.filter((w) => w !== me) : []

  let seq = 0
  const ev = (p: Omit<GameEvent, 'id' | 'createdAt'>): GameEvent =>
    makeEvent({ ...p, id: `s${seed}_${seq}`, createdAt: seq++ })

  const events: GameEvent[] = []
  const alive = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9])
  const others = (excl: number[]) => [...alive].filter((x) => !excl.includes(x))

  // Day 1: the real seer claims and reports a TRUTHFUL check.
  if (rng() < 0.85) {
    events.push(ev({ day: 1, phase: 'day', actor: seer, type: 'claim_role', roleClaim: 'seer' }))
    const t = pick(others([seer]), rng)
    events.push(
      ev({
        day: 1,
        phase: 'day',
        actor: seer,
        target: t,
        type: truth.get(t) === 'werewolf' ? 'seer_check_bad' : 'seer_check_good',
      }),
    )
  }

  // A wolf may fake-claim seer (counterclaim) and fake-check a townsperson.
  if (rng() < 0.4) {
    const w = pick(wolves, rng)
    if (w !== seer) {
      events.push(ev({ day: 1, phase: 'day', actor: w, type: 'claim_role', roleClaim: 'seer' }))
      const townPool = others([w]).filter((x) => truth.get(x) !== 'werewolf')
      if (townPool.length) {
        events.push(ev({ day: 1, phase: 'day', actor: w, target: pick(townPool, rng), type: 'seer_check_bad' }))
      }
    }
  }

  // Accusations: town tends to hit wolves; wolves hit town.
  const nAcc = Math.floor(rng() * 4)
  for (let i = 0; i < nAcc; i++) {
    const a = pick([...alive], rng)
    const pool = others([a])
    if (!pool.length) continue
    const aIsWolf = truth.get(a) === 'werewolf'
    let t: number
    if (aIsWolf) {
      const town = pool.filter((x) => truth.get(x) !== 'werewolf')
      t = town.length ? pick(town, rng) : pick(pool, rng)
    } else {
      const wolfTargets = pool.filter((x) => truth.get(x) === 'werewolf')
      t = rng() < 0.6 && wolfTargets.length ? pick(wolfTargets, rng) : pick(pool, rng)
    }
    events.push(ev({ day: 1, phase: 'day', actor: a, target: t, type: rng() < 0.5 ? 'accuse' : 'want_vote' }))
  }

  // Some protects.
  if (rng() < 0.4) {
    const a = pick([...alive], rng)
    const pool = others([a])
    if (pool.length) events.push(ev({ day: 1, phase: 'day', actor: a, target: pick(pool, rng), type: 'protect' }))
  }

  // Vote round (phase vote) + exile.
  if (rng() < 0.6) {
    for (const v of [...alive]) {
      const pool = others([v])
      if (pool.length) events.push(ev({ day: 1, phase: 'vote', actor: v, target: pick(pool, rng), type: 'vote' }))
    }
    const tally = new Map<number, number>()
    events.filter((e) => e.type === 'vote' && e.day === 1).forEach((e) => tally.set(e.target!, (tally.get(e.target!) ?? 0) + 1))
    const exiled = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0]
    if (exiled !== undefined) {
      events.push(ev({ day: 1, phase: 'vote', actor: 'system', target: exiled, type: 'exile' }))
      alive.delete(exiled)
    }
  }

  // Night: wolves knife a townsperson.
  const killPool = others([]).filter((x) => truth.get(x) !== 'werewolf')
  if (killPool.length) {
    const k = pick(killPool, rng)
    events.push(ev({ day: 1, phase: 'night', actor: 'wolves', target: k, type: 'wolf_kill' }))
    alive.delete(k)
  }

  return { seed, me, myRole, partners, truth, events }
}

const DEATH_TYPES = new Set(['death', 'exile', 'wolf_kill', 'witch_poison', 'gun'])

/** Reconstruct the GameState as it would be after the first `k` events. */
export function stateAt(game: SimGame, k: number): GameState {
  const st = createGameState({
    board: '9-standard',
    myNumber: game.me,
    myRole: game.myRole,
    wolfPartners: game.partners,
    rules: DEFAULT_RULES,
    now: 1,
    id: `bench-${game.seed}`,
  })
  const evs = game.events.slice(0, k)
  st.events = evs
  const last = evs[evs.length - 1]
  if (last) {
    st.phase = last.phase
    st.day = last.day
  }
  st.players.forEach((p) => {
    p.alive = true
    p.claimRole = undefined
  })
  for (const e of evs) {
    if (DEATH_TYPES.has(e.type) && typeof e.target === 'number') {
      const t = st.players.find((p) => p.id === e.target)
      if (t) t.alive = false
    }
    if (e.type === 'claim_role' && typeof e.actor === 'number' && e.roleClaim) {
      const a = st.players.find((p) => p.id === e.actor)
      if (a) a.claimRole = e.roleClaim
    }
  }
  return st
}
