import type { ActionEval, RecommendedAction, Role } from '../types'
import type { DerivedFacts } from './derive'
import type { Posterior } from './worlds'

const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

export interface Decision {
  action: RecommendedAction
  target?: number
  confidence: number
}

export interface ActionEvalResult {
  actions: ActionEval[]
  decision: Decision
}

function targetable(facts: DerivedFacts): number[] {
  return facts.alive.filter((id) => id !== facts.me && !facts.knownWolves.has(id))
}

/** A god claim that is currently uncontested (credible on its face). */
function credibleGodClaim(facts: DerivedFacts, id: number): Role | null {
  const role = facts.claims.get(id)
  if (!role || role === 'villager' || role === 'unknown' || role === 'werewolf') return null
  if ((facts.godClaimants.get(role)?.length ?? 0) >= 2) return null
  return role
}

/**
 * Is there ANY concrete, grounded material that justifies acting this round?
 * If not, the engine refuses to vote and recommends waiting — this is the
 * single most important guard against low-information overcommitment.
 */
export function hasActionableEvidence(facts: DerivedFacts, wolf: boolean): boolean {
  if (facts.verifiedBad.size > 0) return true
  if (facts.contestedGodRoles.size > 0) return true
  let maxAccused = 0
  facts.accusedByCount.forEach((n) => (maxAccused = Math.max(maxAccused, n)))
  if (maxAccused >= 2) return true
  if (facts.votes.size >= 2) return true
  if (facts.alive.length <= 3) return true
  if (wolf) {
    // A wolf can act when there is a conflict to exploit: someone attacks me AND
    // someone else already wants a player out (a vote that can land).
    let attacked = false
    facts.attacksMe.forEach((n) => {
      if (n > 0) attacked = true
    })
    let wantOut = false
    facts.wantOutBy.forEach((voters) => {
      if (voters.size > 0) wantOut = true
    })
    if (attacked && wantOut) return true
  }
  return false
}

function townVote(facts: DerivedFacts, posterior: Posterior, id: number, gate: boolean): ActionEval {
  const verifiedBad = facts.verifiedBad.has(id)
  const wolfP = posterior.wolfProb.get(id) ?? 0
  const god = credibleGodClaim(facts, id)
  const benefit = verifiedBad ? 0.95 : clamp01(wolfP)
  let risk = (1 - benefit) * (god ? 1.0 : 0.65)
  if (god === 'hunter') risk += 0.15
  risk = clamp01(risk)
  const assumptions: string[] = []
  if (verifiedBad && facts.trustedSeer !== null) assumptions.push(`假設 ${facts.trustedSeer} 是真預言家`)
  if (!verifiedBad) assumptions.push('假設目前的發言與站隊屬實')
  return {
    kind: 'vote',
    target: id,
    label: `投 ${id}`,
    benefit,
    risk,
    net: benefit - risk,
    assumptions,
    whatWouldChange: ['若出現對跳預言家', '若有新的查驗或反水'],
    tooEarly: !gate,
  }
}

function wolfPush(facts: DerivedFacts, id: number, gate: boolean): ActionEval {
  const atkMe = (facts.attacksMe.get(id) ?? 0) > 0 ? 1 : 0
  const pressured = Math.min(facts.accusedByCount.get(id) ?? 0, 2) / 2
  const wanters = facts.wantOutBy.get(id)
  const someoneWantsOut = (wanters?.size ?? 0) > 0
  const godWantsOut = wanters ? [...wanters].some((v) => credibleGodClaim(facts, v) !== null) : false
  const noClaim = !facts.claims.get(id)
  const god = credibleGodClaim(facts, id)

  let benefit =
    0.3 * atkMe +
    0.3 * (godWantsOut ? 1 : 0) +
    0.18 * pressured +
    0.12 * (someoneWantsOut ? 1 : 0) +
    0.12 * (noClaim ? 1 : 0)
  if (god) benefit -= 0.5
  if (god === 'hunter') benefit -= 0.2
  benefit = clamp01(benefit)

  const hasMaterial = atkMe > 0 || someoneWantsOut || pressured > 0
  const risk = clamp01(god ? 0.6 : hasMaterial ? 0.18 : 0.42)

  const assumptions: string[] = []
  if (godWantsOut) {
    const ally = [...(wanters ?? [])].find((v) => credibleGodClaim(facts, v) !== null)
    if (ally !== undefined) assumptions.push(`順 ${ally} 的票，把火力帶到 ${id}`)
  }
  if (atkMe) assumptions.push(`${id} 在踩我，可以反框`)
  if (assumptions.length === 0) assumptions.push('需要場上先有可利用的踩 / 票型')

  return {
    kind: 'push',
    target: id,
    label: `帶投 ${id}`,
    benefit,
    risk,
    net: benefit - risk,
    assumptions,
    whatWouldChange: ['若有人對跳並自證', '若票型轉向你'],
    tooEarly: !gate,
  }
}

function waitAction(gate: boolean): ActionEval {
  return {
    kind: 'wait',
    label: '先聽 / 暫不定票',
    benefit: gate ? 0.4 : 0.6,
    risk: 0.05,
    net: gate ? 0.35 : 0.55,
    assumptions: [],
    whatWouldChange: ['等查驗、對跳或票型出現再定票'],
    tooEarly: false,
  }
}

export function evaluateActions(facts: DerivedFacts, posterior: Posterior): ActionEvalResult {
  const wolf = facts.myTeam === 'wolf'
  const cands = targetable(facts)
  const gate = hasActionableEvidence(facts, wolf) && !posterior.empty

  const wait = waitAction(gate)
  const candActions = cands.map((id) => (wolf ? wolfPush(facts, id, gate) : townVote(facts, posterior, id, gate)))
  candActions.sort((a, b) => b.net - a.net)

  const actions = [wait, ...candActions]

  // Decision: refuse to act without grounded material; otherwise take the best
  // candidate only if it clearly beats waiting.
  let decision: Decision
  const best = candActions[0]
  if (!gate || !best || best.net <= wait.net || best.tooEarly) {
    decision = {
      action: 'wait',
      confidence: gate ? 0.5 : 0.62,
    }
  } else {
    // Town confidence is the *calibrated* posterior wolf-probability of the
    // target (so 86%-confidence claims match ~86% accuracy). Wolf "push"
    // confidence is play-quality based (I already know the town targets).
    let confidence: number
    if (wolf) {
      const second = candActions[1]?.net ?? 0
      confidence = 0.5 + best.net * 0.35 + (best.net - second) * 0.3
    } else {
      confidence = best.target !== undefined ? (posterior.wolfProb.get(best.target) ?? 0.5) : 0.5
    }
    decision = {
      action: 'vote',
      target: best.target,
      confidence: Math.max(0.5, Math.min(0.95, Number(clamp01(confidence).toFixed(2)))),
    }
  }

  return { actions, decision }
}

export { credibleGodClaim }
