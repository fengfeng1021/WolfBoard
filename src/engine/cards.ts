import type { CardTag, CardView, GameEvent, GameState, Stance } from '../types'
import { EVENT_LABEL, ROLE_LABEL } from '../data/labels'
import type { DerivedFacts } from './derive'
import { ROLE_INDEX, type Posterior } from './worlds'

export const CARD_TAG_LABEL: Record<NonNullable<CardTag>, string> = {
  ally: '狼隊友',
  checkedWolf: '查殺',
  checkedGood: '金水',
  counterclaim: '對跳',
  confirmedGod: '明神',
  highRisk: '高危',
  hardToPush: '可抗推',
  silent: '沉默',
  attacksMe: '踩我',
}

function describeFromPerspective(e: GameEvent, p: number): string {
  if (e.type === 'claim_role' && e.actor === p) return `跳${ROLE_LABEL[e.roleClaim ?? 'unknown']}`
  if (e.actor === p && e.target != null) return `${EVENT_LABEL[e.type]} ${e.target}`
  if (e.target === p) {
    if (e.type === 'wolf_kill') return '被刀'
    if (e.type === 'witch_poison') return '被毒'
    if (e.type === 'exile') return '被票出'
    if (e.type === 'gun') return '被槍'
    return `被${EVENT_LABEL[e.type]}`
  }
  return EVENT_LABEL[e.type]
}

function lastKeyEvent(state: GameState, p: number): string | undefined {
  for (let i = state.events.length - 1; i >= 0; i--) {
    const e = state.events[i]
    if (e.actor === p || e.target === p) return describeFromPerspective(e, p)
  }
  return undefined
}

/** Find this player's current vote target (or want-vote target if no live vote). */
function voteFor(facts: DerivedFacts, p: number): { target: number; kind: 'vote' | 'want' } | undefined {
  const v = facts.votes.get(p)
  if (typeof v === 'number') return { target: v, kind: 'vote' }
  for (const [target, voters] of facts.wantOutBy) {
    if (voters.has(p)) return { target, kind: 'want' }
  }
  return undefined
}

function pickTag(
  state: GameState,
  facts: DerivedFacts,
  posterior: Posterior,
  p: number,
): CardTag {
  if (p !== facts.me && facts.knownWolves.has(p)) return 'ally'
  if (facts.verifiedBad.has(p)) return 'checkedWolf'
  if (facts.verifiedGood.has(p)) return 'checkedGood'

  const claim = facts.claims.get(p)
  if (claim && (facts.godClaimants.get(claim)?.length ?? 0) >= 2) return 'counterclaim'

  // confirmed god: claimed a god role that the posterior strongly supports.
  if (claim && claim !== 'villager') {
    const roleIdx =
      claim === 'seer'
        ? ROLE_INDEX.SEER
        : claim === 'witch'
          ? ROLE_INDEX.WITCH
          : claim === 'hunter'
            ? ROLE_INDEX.HUNTER
            : -1
    if (roleIdx >= 0) {
      const pr = posterior.roleProb.get(p)?.[roleIdx] ?? 0
      if (pr >= 0.8) return 'confirmedGod'
      if (pr >= 0.55) return 'hardToPush'
    }
  }

  const wolfProb = posterior.wolfProb.get(p) ?? 0
  if (wolfProb >= 0.55) return 'highRisk'
  if ((facts.attacksMe.get(p) ?? 0) > 0) return 'attacksMe'
  if (facts.silentPlayers.has(p) && state.day >= 2) return 'silent'
  return null
}

export function buildCards(state: GameState, facts: DerivedFacts, posterior: Posterior): CardView[] {
  const me = facts.me
  return state.players.map((player) => {
    const p = player.id
    const stanceToMe: Stance =
      (facts.attacksMe.get(p) ?? 0) > 0
        ? 'attack'
        : facts.protectedBy.get(me)?.has(p)
          ? 'protect'
          : 'none'

    const vote = voteFor(facts, p)
    const tag = player.isMe ? null : pickTag(state, facts, posterior, p)
    // claim comes from the grounded fact layer (events), not a replayed field.
    const claimRole = facts.claims.get(p)

    return {
      id: p,
      alive: player.alive,
      isMe: player.isMe,
      knownRole: player.knownRole,
      claimRole,
      stanceToMe,
      voteTarget: vote?.target,
      voteKind: vote?.kind,
      pressuredBy: facts.accusedByCount.get(p) ?? 0,
      protectedByCount: facts.protectedBy.get(p)?.size ?? 0,
      wolfProb: player.isMe
        ? facts.myTeam === 'wolf'
          ? 1
          : 0
        : (posterior.wolfProb.get(p) ?? 0),
      tag,
      tagLabel: tag ? CARD_TAG_LABEL[tag] : undefined,
      lastEvent: lastKeyEvent(state, p),
    }
  })
}
