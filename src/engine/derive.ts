import type { GameState, Role, Team } from '../types'
import { GOD_ROLES } from '../data/labels'

export interface SeerCheck {
  by: number
  target: number
  good: boolean
  day: number
}

export interface DeathInfo {
  day: number
  target: number
  cause: 'wolf_kill' | 'witch_poison' | 'exile' | 'gun' | 'unknown'
}

/**
 * Structured, deterministic facts derived from the raw event log + roster.
 * Everything the scorer / recommender needs is computed here exactly once.
 */
export interface DerivedFacts {
  me: number
  myRole: Role
  myTeam: Team
  alive: number[]
  dead: number[]
  knownWolves: Set<number>

  /** Latest publicly-claimed role per player (incl. implied seer via checks). */
  claims: Map<number, Role>
  /** God role -> list of players claiming it. */
  godClaimants: Map<Role, number[]>
  /** God roles claimed by 2+ players (a counterclaim). */
  contestedGodRoles: Set<Role>

  seerChecks: SeerCheck[]
  /** Working seer if exactly one seer is claimed; else null (contested/none). */
  trustedSeer: number | null
  verifiedGood: Set<number>
  verifiedBad: Set<number>

  /** actor -> set of players they accused / suspected / wanted out. */
  accuseTargets: Map<number, Set<number>>
  /** target -> number of distinct players pressuring them. */
  accusedByCount: Map<number, number>
  /** target -> set of players who explicitly want them voted out. */
  wantOutBy: Map<number, Set<number>>
  /** target -> set of players who defended them. */
  protectedBy: Map<number, Set<number>>
  /** actor -> how many times they pressured ME. */
  attacksMe: Map<number, number>

  /** Current (latest) vote round: voter -> target or 'abstain'. */
  votes: Map<number, number | 'abstain'>

  deaths: DeathInfo[]
  silentPlayers: Set<number>
  totalGodClaims: number
}

function pushMap<K, V>(map: Map<K, Set<V>>, key: K, value: V) {
  if (!map.has(key)) map.set(key, new Set())
  map.get(key)!.add(value)
}

const ACTOR_TYPES = new Set([
  'accuse',
  'suspect',
  'want_vote',
  'protect',
  'claim_role',
  'seer_check_good',
  'seer_check_bad',
])

export function deriveFacts(state: GameState): DerivedFacts {
  const me = state.myNumber
  const myTeam: Team = state.myRole === 'werewolf' ? 'wolf' : 'town'

  const alive = state.players.filter((p) => p.alive).map((p) => p.id)
  const dead = state.players.filter((p) => !p.alive).map((p) => p.id)

  const knownWolves = new Set<number>()
  if (state.myRole === 'werewolf') {
    knownWolves.add(me)
    state.wolfPartners.forEach((n) => knownWolves.add(n))
  }
  state.players.forEach((p) => {
    if (p.knownRole === 'werewolf') knownWolves.add(p.id)
  })

  const claims = new Map<number, Role>()
  const godClaimants = new Map<Role, number[]>()
  const seerChecks: SeerCheck[] = []
  const accuseTargets = new Map<number, Set<number>>()
  const wantOutBy = new Map<number, Set<number>>()
  const protectedBy = new Map<number, Set<number>>()
  const attacksMe = new Map<number, number>()
  const accusersByTarget = new Map<number, Set<number>>()
  const deaths: DeathInfo[] = []
  const actedPlayers = new Set<number>()

  // Find the latest vote round (max day that has any vote/abstain event).
  let latestVoteDay = -1
  for (const e of state.events) {
    if ((e.type === 'vote' || e.type === 'abstain') && e.day > latestVoteDay) {
      latestVoteDay = e.day
    }
  }
  const votes = new Map<number, number | 'abstain'>()

  // Only count pressure (accuse / want-out / protect) from players who are still
  // alive — a dead player's stance is no longer actionable this round.
  const aliveSet = new Set(alive)

  for (const e of state.events) {
    const actorNum = typeof e.actor === 'number' ? e.actor : undefined
    if (actorNum !== undefined && ACTOR_TYPES.has(e.type)) actedPlayers.add(actorNum)

    switch (e.type) {
      case 'claim_role': {
        // Latest explicit claim wins (overwrites an implied seer from a check).
        if (actorNum !== undefined && e.roleClaim) claims.set(actorNum, e.roleClaim)
        break
      }
      case 'seer_check_good':
      case 'seer_check_bad': {
        if (actorNum !== undefined && e.target !== undefined) {
          seerChecks.push({
            by: actorNum,
            target: e.target,
            good: e.type === 'seer_check_good',
            day: e.day,
          })
          // Reporting a check implies a seer claim *only if* the player hasn't
          // claimed some other role — a self-contradicting claimant isn't trusted.
          if (!claims.has(actorNum)) claims.set(actorNum, 'seer')
        }
        break
      }
      case 'accuse':
      case 'suspect':
      case 'want_vote': {
        if (actorNum !== undefined && e.target !== undefined && aliveSet.has(actorNum)) {
          pushMap(accuseTargets, actorNum, e.target)
          pushMap(accusersByTarget, e.target, actorNum)
          if (e.type === 'want_vote') pushMap(wantOutBy, e.target, actorNum)
          if (e.target === me) {
            attacksMe.set(actorNum, (attacksMe.get(actorNum) ?? 0) + 1)
          }
        }
        break
      }
      case 'protect': {
        if (actorNum !== undefined && e.target !== undefined && aliveSet.has(actorNum)) {
          pushMap(protectedBy, e.target, actorNum)
        }
        break
      }
      case 'vote': {
        if (actorNum !== undefined && e.day === latestVoteDay && e.target !== undefined) {
          votes.set(actorNum, e.target)
        }
        break
      }
      case 'abstain': {
        if (actorNum !== undefined && e.day === latestVoteDay) {
          votes.set(actorNum, 'abstain')
        }
        break
      }
      case 'wolf_kill': {
        if (e.target !== undefined) deaths.push({ day: e.day, target: e.target, cause: 'wolf_kill' })
        break
      }
      case 'witch_poison': {
        if (e.target !== undefined) deaths.push({ day: e.day, target: e.target, cause: 'witch_poison' })
        break
      }
      case 'exile': {
        if (e.target !== undefined) deaths.push({ day: e.day, target: e.target, cause: 'exile' })
        break
      }
      case 'gun': {
        if (e.target !== undefined) deaths.push({ day: e.day, target: e.target, cause: 'gun' })
        break
      }
      case 'death': {
        if (e.target !== undefined) deaths.push({ day: e.day, target: e.target, cause: 'unknown' })
        break
      }
      default:
        break
    }
  }

  const accusedByCount = new Map<number, number>()
  accusersByTarget.forEach((set, target) => accusedByCount.set(target, set.size))

  // God-claim map is built from each player's FINAL claim, so one physical player
  // contributes at most one god role (a witch who reports a check stays a witch).
  for (const [player, role] of claims) {
    if (GOD_ROLES.includes(role)) {
      if (!godClaimants.has(role)) godClaimants.set(role, [])
      godClaimants.get(role)!.push(player)
    }
  }

  const contestedGodRoles = new Set<Role>()
  let totalGodClaims = 0
  godClaimants.forEach((players, role) => {
    totalGodClaims += players.length
    if (players.length >= 2) contestedGodRoles.add(role)
  })

  // Trusted seer: exactly one seer claimant -> working seer.
  const seerClaimants = godClaimants.get('seer') ?? []
  const trustedSeer = seerClaimants.length === 1 ? seerClaimants[0] : null

  const verifiedGood = new Set<number>()
  const verifiedBad = new Set<number>()
  if (trustedSeer !== null) {
    for (const c of seerChecks) {
      if (c.by !== trustedSeer) continue
      if (c.good) verifiedGood.add(c.target)
      else verifiedBad.add(c.target)
    }
  }

  const silentPlayers = new Set<number>()
  for (const id of alive) {
    if (id === me) continue
    if (!actedPlayers.has(id)) silentPlayers.add(id)
  }

  return {
    me,
    myRole: state.myRole,
    myTeam,
    alive,
    dead,
    knownWolves,
    claims,
    godClaimants,
    contestedGodRoles,
    seerChecks,
    trustedSeer,
    verifiedGood,
    verifiedBad,
    accuseTargets,
    accusedByCount,
    wantOutBy,
    protectedBy,
    attacksMe,
    votes,
    deaths,
    silentPlayers,
    totalGodClaims,
  }
}
