import type { GameState, Role } from '../types'
import type { DerivedFacts } from './derive'

// ---------------------------------------------------------------------------
// Possible-world (hypothesis) engine — Layers 1 & 2.
//
// We enumerate every role assignment consistent with the 9-player composition
// AND with what *I* privately know, filter by HARD constraints (a real seer's
// own reported checks must hold), then weight each surviving world by a soft
// likelihood (town players almost never fake-claim a god; wolves do; a wolf-kill
// victim is almost always town; weak behavioural priors). Normalising gives a
// posterior over wolf teams and roles. This is the constraint-aware,
// evidence-grounded core that replaces the old weighted scorer.
// ---------------------------------------------------------------------------

const WOLF = 0
const SEER = 1
const WITCH = 2
const HUNTER = 3
const VILLAGER = 4

const ROLE_INT: Record<Role, number> = {
  werewolf: WOLF,
  seer: SEER,
  witch: WITCH,
  hunter: HUNTER,
  villager: VILLAGER,
  unknown: -1,
}

// 9-player standard composition.
const COMPOSITION = [3, 1, 1, 1, 3] // [wolf, seer, witch, hunter, villager]

// --- likelihood weights (log space) ---------------------------------------
const W_TRUE_GOD_CLAIM = 0.4 // a real god publicly claiming their role
const W_WOLF_FAKE_CLAIM = 0.0 // a wolf fake-claiming a god is normal play
const W_TOWN_FAKE_CLAIM = -3.2 // a TOWN player fake-claiming a god is very rare
const W_VILLAGER_CLAIM = 0.0 // claiming villager is neutral
const W_WOLFKILL_VICTIM_WOLF = -1.6 // wolves rarely knife their own
const W_WOLFKILL_VICTIM_TOWN = 0.25
// behavioural priors are intentionally tiny so a single accusation never
// dominates the much larger claim signals.
const W_TOWN_HITS_WOLF = 0.16
const W_TOWN_HITS_TOWN = -0.08

export interface Posterior {
  considered: number
  feasible: number
  /** player -> P(wolf) */
  wolfProb: Map<number, number>
  /** player -> role -> probability */
  roleProb: Map<number, number[]>
  topWolfTeams: { team: number[]; prob: number }[]
  /** true when no world satisfies the hard constraints (events contradict). */
  empty: boolean
}

interface ClaimInfo {
  player: number
  roleInt: number
}

function buildFixed(state: GameState, facts: DerivedFacts): Map<number, number> {
  const fixed = new Map<number, number>()
  fixed.set(facts.me, ROLE_INT[state.myRole] ?? VILLAGER)
  facts.knownWolves.forEach((id) => fixed.set(id, WOLF))
  state.players.forEach((p) => {
    if (p.knownRole && ROLE_INT[p.knownRole] >= 0) fixed.set(p.id, ROLE_INT[p.knownRole])
  })
  return fixed
}

/** Enumerate all complete role assignments consistent with `fixed` + composition. */
function enumerate(players: number[], fixed: Map<number, number>): number[][] {
  const remainingCounts = [...COMPOSITION]
  for (const r of fixed.values()) remainingCounts[r] -= 1
  if (remainingCounts.some((c) => c < 0)) return [] // fixed roles overflow composition

  const free = players.filter((p) => !fixed.has(p))
  const results: number[][] = []
  const assign = new Map<number, number>(fixed)

  const recurse = (idx: number) => {
    if (idx === free.length) {
      const arr: number[] = []
      for (const p of players) arr[p] = assign.get(p)!
      results.push(arr)
      return
    }
    const player = free[idx]
    for (let role = 0; role < 5; role++) {
      if (remainingCounts[role] <= 0) continue
      remainingCounts[role] -= 1
      assign.set(player, role)
      recurse(idx + 1)
      assign.delete(player)
      remainingCounts[role] += 1
    }
  }
  recurse(0)
  return results
}

export function computePosterior(state: GameState, facts: DerivedFacts): Posterior {
  const players = state.players.map((p) => p.id).sort((a, b) => a - b)
  const fixed = buildFixed(state, facts)

  // Pre-extract event signals once.
  const claims: ClaimInfo[] = []
  facts.claims.forEach((role, player) => {
    const ri = ROLE_INT[role]
    if (ri >= 0) claims.push({ player, roleInt: ri })
  })
  // checks grouped by reporter
  const checksBy = new Map<number, { target: number; good: boolean }[]>()
  for (const c of facts.seerChecks) {
    if (!checksBy.has(c.by)) checksBy.set(c.by, [])
    checksBy.get(c.by)!.push({ target: c.target, good: c.good })
  }
  const wolfKillVictims = facts.deaths.filter((d) => d.cause === 'wolf_kill').map((d) => d.target)
  // alive accusations (a -> set targets), a != me
  const accusations: { a: number; t: number }[] = []
  facts.accuseTargets.forEach((targets, a) => {
    if (a === facts.me) return
    targets.forEach((t) => accusations.push({ a, t }))
  })

  const worlds = enumerate(players, fixed)
  const considered = worlds.length

  const weights: number[] = []
  const feasibleWorlds: number[][] = []

  for (const role of worlds) {
    // --- HARD constraint: the real seer's own reported checks must hold ------
    let realSeer = -1
    for (const p of players) if (role[p] === SEER) realSeer = p
    let ok = true
    const seerChecks = realSeer >= 0 ? checksBy.get(realSeer) : undefined
    if (seerChecks) {
      for (const ch of seerChecks) {
        const targetIsWolf = role[ch.target] === WOLF
        if (ch.good && targetIsWolf) {
          ok = false
          break
        }
        if (!ch.good && !targetIsWolf) {
          ok = false
          break
        }
      }
    }
    if (!ok) continue

    // --- soft likelihood ----------------------------------------------------
    let logW = 0
    for (const c of claims) {
      const actual = role[c.player]
      if (actual === c.roleInt) logW += W_TRUE_GOD_CLAIM
      else if (c.roleInt === VILLAGER) logW += W_VILLAGER_CLAIM
      else if (actual === WOLF) logW += W_WOLF_FAKE_CLAIM
      else logW += W_TOWN_FAKE_CLAIM
    }
    for (const v of wolfKillVictims) {
      logW += role[v] === WOLF ? W_WOLFKILL_VICTIM_WOLF : W_WOLFKILL_VICTIM_TOWN
    }
    for (const { a, t } of accusations) {
      if (role[a] === WOLF) continue // wolves accuse anyone -> no signal
      logW += role[t] === WOLF ? W_TOWN_HITS_WOLF : W_TOWN_HITS_TOWN
    }

    feasibleWorlds.push(role)
    weights.push(logW)
  }

  const feasible = feasibleWorlds.length
  const wolfProb = new Map<number, number>()
  const roleProb = new Map<number, number[]>()
  players.forEach((p) => {
    wolfProb.set(p, 0)
    roleProb.set(p, [0, 0, 0, 0, 0])
  })

  if (feasible === 0) {
    return { considered, feasible: 0, wolfProb, roleProb, topWolfTeams: [], empty: true }
  }

  // softmax-normalise the weights
  const maxW = Math.max(...weights)
  const probs = weights.map((w) => Math.exp(w - maxW))
  const sum = probs.reduce((a, b) => a + b, 0)
  for (let i = 0; i < probs.length; i++) probs[i] /= sum

  const teamProb = new Map<string, { team: number[]; prob: number }>()
  for (let i = 0; i < feasibleWorlds.length; i++) {
    const role = feasibleWorlds[i]
    const pr = probs[i]
    const team: number[] = []
    for (const p of players) {
      const arr = roleProb.get(p)!
      arr[role[p]] += pr
      if (role[p] === WOLF) {
        wolfProb.set(p, wolfProb.get(p)! + pr)
        team.push(p)
      }
    }
    const key = team.join(',')
    const existing = teamProb.get(key)
    if (existing) existing.prob += pr
    else teamProb.set(key, { team, prob: pr })
  }

  const topWolfTeams = [...teamProb.values()].sort((a, b) => b.prob - a.prob).slice(0, 5)

  return { considered, feasible, wolfProb, roleProb, topWolfTeams, empty: false }
}

export const ROLE_INDEX = { WOLF, SEER, WITCH, HUNTER, VILLAGER }
