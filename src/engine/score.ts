import type { GameState, Player, PlayerScores, Role, Team } from '../types'
import { GOD_ROLES, ROLE_LABEL } from '../data/labels'
import type { DerivedFacts } from './derive'
import { neutralScores } from './factory'

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n))

function addTag(tags: string[], tag: string) {
  if (!tags.includes(tag)) tags.push(tag)
}

/** Is `player`'s god claim currently uncontested (credible on its face)? */
export function hasCredibleGodClaim(facts: DerivedFacts, player: number): Role | null {
  const role = facts.claims.get(player)
  if (!role || !GOD_ROLES.includes(role)) return null
  if (facts.contestedGodRoles.has(role)) return null
  return role
}

/**
 * Compute every score dimension for every player from the derived facts.
 * Returns a fresh players array (does not mutate input).
 */
export function scorePlayers(state: GameState, facts: DerivedFacts): Player[] {
  return state.players.map((p) => {
    const s = neutralScores()
    const tags: string[] = []
    let team: Team = 'unknown'

    if (p.isMe) {
      // My own seat — I know exactly who I am.
      applyKnownSelf(s, state.myRole)
      team = state.myRole === 'werewolf' ? 'wolf' : 'town'
      addTag(tags, '我')
      return { ...p, scores: s, tags, team }
    }

    if (facts.knownWolves.has(p.id)) {
      // A teammate I privately know is a wolf.
      s.wolf = 100
      s.town = 0
      s.killValue = 0
      s.pushValue = 5
      s.persuadeValue = 90
      team = 'wolf'
      addTag(tags, '狼隊友')
      return { ...p, scores: s, tags, team }
    }

    // ---- claims -----------------------------------------------------------
    const claim = facts.claims.get(p.id)
    if (claim && GOD_ROLES.includes(claim)) {
      const credible = hasCredibleGodClaim(facts, p.id) !== null
      addTag(tags, `跳${ROLE_LABEL[claim]}`)
      if (claim === 'seer') s.seer += credible ? 55 : 25
      if (claim === 'witch') s.witch += credible ? 50 : 22
      if (claim === 'hunter') s.hunter += credible ? 50 : 22
      if (credible) {
        s.town += 18
        s.wolf -= 12
      } else {
        // Contested god claim: one of the claimants is lying.
        s.wolf += 16
        addTag(tags, '對跳')
      }
    } else if (claim === 'villager') {
      addTag(tags, '報民')
    }

    // ---- seer check results ----------------------------------------------
    if (facts.verifiedGood.has(p.id)) {
      s.town += 45
      s.wolf -= 40
      addTag(tags, '金水')
    }
    if (facts.verifiedBad.has(p.id)) {
      s.wolf += 45
      s.town -= 38
      addTag(tags, '查殺')
    }
    // Checks reported by a *contested* seer still carry weak weight.
    if (facts.trustedSeer === null) {
      for (const c of facts.seerChecks) {
        if (c.target !== p.id) continue
        if (c.good) s.town += 8
        else s.wolf += 10
      }
    }

    // ---- speaking graph ---------------------------------------------------
    const accusedBy = facts.accusedByCount.get(p.id) ?? 0
    if (accusedBy >= 2) {
      s.wolf += 6 * Math.min(accusedBy, 3)
      s.pushValue += 10
      addTag(tags, '被踩')
    }

    // Pressuring verified-good players, or protecting verified-bad players,
    // is wolf-like behaviour.
    const myAccuses = facts.accuseTargets.get(p.id)
    if (myAccuses) {
      for (const t of myAccuses) {
        if (facts.verifiedGood.has(t)) {
          s.wolf += 14
          addTag(tags, '踩好人')
        }
      }
    }
    facts.protectedBy.forEach((protectors, target) => {
      if (protectors.has(p.id) && facts.verifiedBad.has(target)) {
        s.wolf += 16
        addTag(tags, '抬狼')
      }
    })

    // Attacks on me raise danger (and, if I'm town, mild wolf suspicion).
    const atkMe = facts.attacksMe.get(p.id) ?? 0
    if (atkMe > 0) {
      s.dangerValue += 22 * Math.min(atkMe, 3)
      addTag(tags, '踩你')
      if (facts.myTeam === 'town') s.wolf += 6 * Math.min(atkMe, 2)
    }

    // Lying low draws mild suspicion late in the game.
    if (facts.silentPlayers.has(p.id) && state.day >= 2) {
      s.wolf += 6
      addTag(tags, '沉默')
    }

    // ---- current vote round ----------------------------------------------
    const voteTarget = facts.votes.get(p.id)
    if (typeof voteTarget === 'number' && facts.verifiedGood.has(voteTarget)) {
      s.wolf += 12
      addTag(tags, '投好人')
    }
    if (voteTarget === 'abstain' && state.phase === 'vote') {
      s.wolf += 4
    }

    // ---- derived strategic dimensions ------------------------------------
    s.wolf = clamp(s.wolf)
    s.town = clamp(s.town)
    s.seer = clamp(s.seer)
    s.witch = clamp(s.witch)
    s.hunter = clamp(s.hunter)

    team = s.wolf >= 62 ? 'wolf' : s.town >= 62 ? 'town' : 'unknown'

    // pushValue — how sellable this player is as a wolf to the table.
    const noClaim = !claim
    s.pushValue = clamp(
      s.wolf * 0.6 +
        (noClaim ? 16 : 0) +
        (accusedBy >= 2 ? 12 : 0) -
        (hasCredibleGodClaim(facts, p.id) ? 30 : 0) -
        (facts.verifiedGood.has(p.id) ? 40 : 0),
    )

    // killValue — wolf night-kill priority. Gods + strong town first.
    let kill = 20
    if (facts.verifiedGood.has(p.id)) kill += 20
    if (hasCredibleGodClaim(facts, p.id) === 'seer') kill += 55
    else if (hasCredibleGodClaim(facts, p.id) === 'witch') kill += 30
    else if (hasCredibleGodClaim(facts, p.id) === 'hunter') kill += 10 // gun risk -> lower
    kill += Math.max(0, s.town - 40) * 0.4
    s.killValue = clamp(kill)

    // persuadeValue — likely to follow my vote.
    let persuade = 25
    const theyWantOut = facts.accuseTargets.get(p.id)
    if (theyWantOut && theyWantOut.size > 0) persuade += 12 // active voter, has a target
    if (atkMe > 0) persuade -= 18
    if (team === 'town' && facts.myTeam === 'town') persuade += 10
    s.persuadeValue = clamp(persuade)

    s.dangerValue = clamp(s.dangerValue)

    return { ...p, scores: s, tags, team }
  })
}

function applyKnownSelf(s: PlayerScores, role: Role) {
  if (role === 'werewolf') {
    s.wolf = 100
    s.town = 0
  } else {
    s.wolf = 0
    s.town = 100
  }
  if (role === 'seer') s.seer = 100
  if (role === 'witch') s.witch = 100
  if (role === 'hunter') s.hunter = 100
  s.killValue = 0
  s.pushValue = 0
}
