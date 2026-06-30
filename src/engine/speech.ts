import type { EvidenceRef, GameEvent, GameState, GroundedLine, Role } from '../types'
import { ROLE_LABEL, ROLE_SHORT } from '../data/labels'
import type { DerivedFacts } from './derive'
import type { Posterior } from './worlds'
import { credibleGodClaim, type Decision } from './actions'

export interface SpeechBundle {
  goal: string
  angle: string
  shortScript: string
  backupScript?: string
  lines: GroundedLine[]
  reasonChain: string[]
  risks: string[]
  forbiddenLines: string[]
}

// --- evidence finders: return a ref ONLY when a real event backs the claim ---

function lastEvent(state: GameState, pred: (e: GameEvent) => boolean): GameEvent | undefined {
  for (let i = state.events.length - 1; i >= 0; i--) {
    if (pred(state.events[i])) return state.events[i]
  }
  return undefined
}

function claimEvidence(state: GameState, player: number): { ref: EvidenceRef; role: Role } | undefined {
  const claim = lastEvent(state, (e) => e.type === 'claim_role' && e.actor === player && !!e.roleClaim)
  if (claim) return { ref: { eventId: claim.id, label: `${player} 跳${ROLE_LABEL[claim.roleClaim!]}` }, role: claim.roleClaim! }
  // implied seer via a reported check
  const check = lastEvent(state, (e) => (e.type === 'seer_check_good' || e.type === 'seer_check_bad') && e.actor === player)
  if (check) return { ref: { eventId: check.id, label: `${player} 報查驗` }, role: 'seer' }
  return undefined
}

function checkEvidence(state: GameState, by: number, target: number, good: boolean): EvidenceRef | undefined {
  const t = good ? 'seer_check_good' : 'seer_check_bad'
  const e = lastEvent(state, (ev) => ev.type === t && ev.actor === by && ev.target === target)
  return e ? { eventId: e.id, label: `${by} ${good ? '報金水' : '查殺'} ${target}` } : undefined
}

function attacksMeEvidence(state: GameState, by: number): EvidenceRef | undefined {
  const me = state.myNumber
  const e = lastEvent(
    state,
    (ev) => (ev.type === 'accuse' || ev.type === 'suspect' || ev.type === 'want_vote') && ev.actor === by && ev.target === me,
  )
  return e ? { eventId: e.id, label: `${by} 踩我 (${e!.type})` } : undefined
}

function wantVoteEvidence(state: GameState, by: number, target: number): EvidenceRef | undefined {
  const e = lastEvent(
    state,
    (ev) => (ev.type === 'want_vote' || ev.type === 'vote') && ev.actor === by && ev.target === target,
  )
  return e ? { eventId: e.id, label: `${by} 想投 ${target}` } : undefined
}

const intent = (text: string): GroundedLine => ({ text, kind: 'intent', evidence: [] })
const fact = (text: string, ev: EvidenceRef): GroundedLine => ({ text, kind: 'fact', evidence: [ev] })

function assemble(lines: GroundedLine[]): string {
  const parts = lines.map((l) => l.text.replace(/[，。]$/, ''))
  return parts.length ? parts.join('，') + '。' : ''
}

// ---------------------------------------------------------------------------
// WAIT — low information: only state what is recorded, plan to keep listening.
// ---------------------------------------------------------------------------
function buildWait(state: GameState, facts: DerivedFacts): SpeechBundle {
  const wolf = facts.myTeam === 'wolf'
  const lines: GroundedLine[] = []
  const reasonChain: string[] = []

  // ground every recorded god claim
  const claimants = new Set<number>()
  facts.godClaimants.forEach((players) => players.forEach((p) => claimants.add(p)))
  for (const p of [...claimants].sort((a, b) => a - b)) {
    const ce = claimEvidence(state, p)
    if (ce) {
      lines.push(fact(`${p} 跳${ROLE_SHORT[ce.role]}我先記`, ce.ref))
      reasonChain.push(`${p} 跳${ROLE_LABEL[ce.role]}，先記著`)
    }
  }

  lines.push(intent('現在還沒查殺、對跳或明確票型'))
  lines.push(
    intent(
      wolf
        ? '我先穩住不急著帶票，看誰站邊、誰帶票，再決定投誰'
        : '我先聽後面發言，看誰站邊、誰帶票，再決定投誰',
    ),
  )

  reasonChain.push('目前沒有查殺、對跳或明確票型')
  reasonChain.push('不能只因為某人沒跳身份就投他')

  const loneSeer = facts.trustedSeer
  const forbiddenLines = loneSeer !== null ? [`不要硬打 ${loneSeer} 是假預言家`, '不要憑空指定要投誰'] : ['不要憑空指定要投誰']

  return {
    goal: '先收集更多發言與站隊',
    angle: '記錄跳身份、查驗、誰踩誰',
    shortScript: assemble(lines),
    backupScript: '等出現查驗、對跳或票型，再回來定票。',
    lines,
    reasonChain: reasonChain.slice(0, 3),
    risks: [wolf ? '太早帶票會露狼視角' : '太早站錯邊會被狼利用'],
    forbiddenLines,
  }
}

// ---------------------------------------------------------------------------
// TOWN VOTE — grounded in the seer check / pressure that drove the decision.
// ---------------------------------------------------------------------------
function buildTownVote(state: GameState, facts: DerivedFacts, target: number): SpeechBundle {
  const lines: GroundedLine[] = []
  const reasonChain: string[] = []

  if (facts.verifiedBad.has(target) && facts.trustedSeer !== null) {
    const ev = checkEvidence(state, facts.trustedSeer, target, false)
    if (ev) {
      lines.push(fact(`預言家 ${facts.trustedSeer} 查殺 ${target}`, ev))
      reasonChain.push(`預言家 ${facts.trustedSeer} 查殺 ${target}`)
    }
  }
  const atkEv = attacksMeEvidence(state, target)
  if (atkEv) {
    lines.push(fact(`${target} 一直在踩我`, atkEv))
    reasonChain.push(`${target} 一直在踩你`)
  }
  if (reasonChain.length === 0) reasonChain.push(`${target} 目前嫌疑最高`)
  lines.push(intent(`這票我投 ${target}`))

  const risks: string[] = []
  if (!facts.verifiedBad.has(target)) risks.push('如果有對跳出現，要重新判斷')
  if (credibleGodClaim(facts, target) === 'hunter') risks.push(`${target} 跳獵，票出可能被開槍`)
  if (risks.length === 0) risks.push('小心狼順著你的票偷帶節奏')

  const forbiddenLines: string[] = []
  if (facts.trustedSeer !== null) forbiddenLines.push(`不要踩 ${facts.trustedSeer} 預言家`)
  if (facts.verifiedGood.size > 0) forbiddenLines.push(`不要投金水 ${[...facts.verifiedGood].join('、')}`)
  if (forbiddenLines.length === 0) forbiddenLines.push('不要沒證據就空踩')

  return {
    goal: `帶大家把票投到 ${target}`,
    angle: facts.verifiedBad.has(target) ? '跟著查殺走' : `把 ${target} 的問題講清楚`,
    shortScript: assemble(lines),
    backupScript: `如果有人保 ${target}，請他先說清楚理由再投。`,
    lines,
    reasonChain: reasonChain.slice(0, 3),
    risks: risks.slice(0, 2),
    forbiddenLines: forbiddenLines.slice(0, 2),
  }
}

// ---------------------------------------------------------------------------
// WOLF PUSH — every framing line must map to a recorded event.
// ---------------------------------------------------------------------------
function buildWolfPush(state: GameState, facts: DerivedFacts, target: number): SpeechBundle {
  const lines: GroundedLine[] = []
  const reasonChain: string[] = []

  const noClaim = !facts.claims.get(target)

  // a credible god who already wants the target out is the ally we ride
  const wanters = [...(facts.wantOutBy.get(target) ?? [])]
  const allyId = wanters.find((v) => credibleGodClaim(facts, v) !== null)
  let allyRole: Role | null = null
  if (allyId !== undefined) {
    allyRole = credibleGodClaim(facts, allyId)
    const ce = claimEvidence(state, allyId)
    const wv = wantVoteEvidence(state, allyId, target)
    if (ce && allyRole) {
      lines.push(fact(`${allyId} 跳${ROLE_SHORT[allyRole]}沒人對跳`, ce.ref))
      reasonChain.push(`${allyId} 跳${ROLE_LABEL[allyRole]}，沒人對跳`)
    }
    if (wv) {
      lines.push(fact(`${allyId} 願意投 ${target}`, wv))
      reasonChain.push(`${allyId} 願意投 ${target}，可以拉票`)
    }
  }

  const atkEv = attacksMeEvidence(state, target)
  if (atkEv) {
    lines.push(fact(noClaim ? `${target} 沒身份還一直踩我` : `${target} 一直在踩我`, atkEv))
    reasonChain.push(noClaim ? `${target} 沒身份，還在踩你` : `${target} 在踩你`)
  } else {
    const wantersOnTarget = wanters.filter((v) => v !== allyId)
    if (wantersOnTarget.length) {
      const wv = wantVoteEvidence(state, wantersOnTarget[0], target)
      if (wv) {
        lines.push(fact(`${wantersOnTarget[0]} 也想投 ${target}`, wv))
        reasonChain.push(`${wantersOnTarget[0]} 也想投 ${target}`)
      }
    }
  }

  lines.push(intent(`這票我改投 ${target}`))
  if (reasonChain.length === 0) reasonChain.push(`場上已經有人想投 ${target}`)

  const forbiddenLines: string[] = []
  if (allyId !== undefined && allyRole) {
    forbiddenLines.push(`不要硬打 ${allyId} 是假${ROLE_LABEL[allyRole]}`)
    if (allyRole === 'hunter') forbiddenLines.push(`不要逼 ${allyId} 開槍帶你`)
  }
  if (forbiddenLines.length === 0) forbiddenLines.push('不要急著自爆，先穩住')

  const risks: string[] = []
  if (allyRole === 'hunter') risks.push(`${allyId} 若真是獵人，硬打他會被開槍`)
  risks.push(`票數要夠，${target} 可能回頭咬你`)

  return {
    goal: `把票帶到 ${target}，放掉壓不動的人`,
    angle: allyId !== undefined ? `順 ${allyId} 的票一起投 ${target}` : `把 ${target} 的疑點講清楚`,
    shortScript: assemble(lines),
    backupScript: allyRole ? `要是有人對跳${ROLE_LABEL[allyRole]}，再回頭看 ${allyId}。` : undefined,
    lines,
    reasonChain: reasonChain.slice(0, 3),
    risks: risks.slice(0, 2),
    forbiddenLines: forbiddenLines.slice(0, 2),
  }
}

export function buildSpeech(
  state: GameState,
  facts: DerivedFacts,
  _posterior: Posterior,
  decision: Decision,
): SpeechBundle {
  if (decision.action === 'vote' && decision.target !== undefined) {
    return facts.myTeam === 'wolf'
      ? buildWolfPush(state, facts, decision.target)
      : buildTownVote(state, facts, decision.target)
  }
  return buildWait(state, facts)
}

/**
 * Independent grounding audit: every `fact` line must reference an event that
 * actually exists in the log. Returns the offending lines (should be empty).
 */
export function auditSpeech(state: GameState, lines: GroundedLine[]): GroundedLine[] {
  const ids = new Set(state.events.map((e) => e.id))
  return lines.filter(
    (l) => l.kind === 'fact' && (l.evidence.length === 0 || l.evidence.some((ev) => !ev.eventId || !ids.has(ev.eventId))),
  )
}
