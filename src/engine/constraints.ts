import type { GameState } from '../types'
import { ROLE_LABEL } from '../data/labels'
import type { DerivedFacts } from './derive'
import type { Posterior } from './worlds'

/**
 * Layer 1 — explicit, human-readable hard-constraint findings.
 * These are the contradictions a careful player would call out at the table.
 */
export function findContradictions(facts: DerivedFacts, posterior: Posterior): string[] {
  const out: string[] = []

  // A counterclaim on any god role — at least one claimant is a wolf.
  facts.contestedGodRoles.forEach((role) => {
    const who = (facts.godClaimants.get(role) ?? []).join(' / ')
    out.push(`${ROLE_LABEL[role]}對跳：${who}，其中必有一狼`)
  })

  // More god claims than gods exist on the board.
  if (facts.totalGodClaims > 3) {
    out.push(`身份太多（${facts.totalGodClaims} 個跳神），至少一個是狼`)
  }

  // A single reporter whose own checks conflict on the same target.
  const byTarget = new Map<number, Map<number, Set<boolean>>>()
  for (const c of facts.seerChecks) {
    if (!byTarget.has(c.by)) byTarget.set(c.by, new Map())
    const m = byTarget.get(c.by)!
    if (!m.has(c.target)) m.set(c.target, new Set())
    m.get(c.target)!.add(c.good)
  }
  byTarget.forEach((m, by) => {
    m.forEach((vals, target) => {
      if (vals.has(true) && vals.has(false)) {
        out.push(`${by} 對 ${target} 的查驗自相矛盾（又金水又查殺）`)
      }
    })
  })

  // The event log admits no consistent world at all.
  if (posterior.empty) {
    out.push('目前的事件互相矛盾，沒有任何身份分配能同時成立')
  }

  // Vote sanity: a dead player recorded a vote, or more votes than living seats.
  const aliveSet = new Set(facts.alive)
  facts.votes.forEach((_t, voter) => {
    if (!aliveSet.has(voter)) out.push(`已出局的 ${voter} 卻有投票紀錄`)
  })
  if (facts.votes.size > facts.alive.length) {
    out.push('投票數超過存活人數')
  }

  return out
}

/** What information, if recorded next, would most sharpen the read. */
export function findMissingEvidence(state: GameState, facts: DerivedFacts): string[] {
  const out: string[] = []
  const seerClaimants = facts.godClaimants.get('seer') ?? []

  if (seerClaimants.length === 0) {
    out.push('還沒有人跳預言家')
  } else if (facts.seerChecks.length === 0) {
    out.push('預言家還沒報查驗（金水 / 查殺）')
  }
  if (facts.contestedGodRoles.size === 0 && seerClaimants.length === 1) {
    out.push('還沒有人對跳，先別把話說死')
  }
  if (facts.accusedByCount.size === 0 && facts.votes.size === 0) {
    out.push('還沒有明確的踩 / 保關係或票型')
  }
  if (state.phase === 'vote' && facts.votes.size < facts.alive.length) {
    out.push(`還有 ${facts.alive.length - facts.votes.size} 人沒記到票`)
  }
  return out
}
