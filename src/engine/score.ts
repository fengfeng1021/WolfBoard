import type { GameState, Player, Team } from '../types'
import type { DerivedFacts } from './derive'
import { ROLE_INDEX, type Posterior } from './worlds'
import { neutralScores } from './factory'

const r100 = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 100)

/**
 * Per-player display scores derived from the posterior (NOT a heuristic table).
 * scores.wolf is the posterior P(wolf); role scores are posterior role
 * probabilities. Cards/tags are produced separately in cards.ts.
 */
export function scorePlayers(state: GameState, facts: DerivedFacts, posterior: Posterior): Player[] {
  return state.players.map((player) => {
    const s = neutralScores()
    let team: Team = 'unknown'

    if (player.isMe) {
      const wolf = facts.myTeam === 'wolf'
      s.wolf = wolf ? 100 : 0
      s.town = wolf ? 0 : 100
      team = facts.myTeam
      return { ...player, scores: s, tags: [], team }
    }

    const wp = posterior.wolfProb.get(player.id) ?? 0
    const rp = posterior.roleProb.get(player.id) ?? [0, 0, 0, 0, 0]
    s.wolf = r100(wp)
    s.town = r100(1 - wp)
    s.seer = r100(rp[ROLE_INDEX.SEER])
    s.witch = r100(rp[ROLE_INDEX.WITCH])
    s.hunter = r100(rp[ROLE_INDEX.HUNTER])
    s.pushValue = r100(wp)
    s.killValue = r100(
      (1 - wp) * 0.5 + rp[ROLE_INDEX.SEER] * 0.5 + rp[ROLE_INDEX.WITCH] * 0.3 + rp[ROLE_INDEX.HUNTER] * 0.1,
    )
    s.persuadeValue = r100(facts.attacksMe.get(player.id) ? 0.2 : 0.5)
    s.dangerValue = r100((facts.attacksMe.get(player.id) ?? 0) > 0 ? 0.7 : 0.1)

    team = wp >= 0.6 ? 'wolf' : wp <= 0.2 ? 'town' : 'unknown'
    return { ...player, scores: s, tags: [], team }
  })
}
