import type { AnalysisResult, GameState, Player, Role } from '../types'
import { ROLE_LABEL, ROLE_SHORT } from '../data/labels'
import type { DerivedFacts } from './derive'
import { hasCredibleGodClaim } from './score'

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function byId(players: Player[]): Map<number, Player> {
  const m = new Map<number, Player>()
  players.forEach((p) => m.set(p.id, p))
  return m
}

/** Alive players that are valid vote/kill targets for me (not me, not my known team). */
function targetable(facts: DerivedFacts): number[] {
  return facts.alive.filter((id) => id !== facts.me && !facts.knownWolves.has(id))
}

function wantsOut(facts: DerivedFacts, voter: number, target: number): boolean {
  return facts.wantOutBy.get(target)?.has(voter) ?? false
}

function noClaim(facts: DerivedFacts, id: number): boolean {
  return !facts.claims.get(id)
}

function confidenceFrom(best: number, second: number): number {
  if (best <= 0) return 0.4
  const gap = best - second
  const c = 0.45 + gap / 120 + best / 260
  return Math.max(0.35, Math.min(0.95, Number(c.toFixed(2))))
}

// ---------------------------------------------------------------------------
// Vote decision (day / vote phases)
// ---------------------------------------------------------------------------

interface Scored {
  id: number
  value: number
}

function rankWolfVote(facts: DerivedFacts): Scored[] {
  return targetable(facts)
    .map((id) => {
      const atkMe = facts.attacksMe.get(id) ?? 0
      const wantOut = facts.wantOutBy.get(id)?.size ?? 0
      const accused = facts.accusedByCount.get(id) ?? 0
      const credibleGod = hasCredibleGodClaim(facts, id)
      const isHunter = credibleGod === 'hunter'
      // Is this player helping push someone *else* out (a vote ally for me)?
      const theirTargets = facts.accuseTargets.get(id)
      const isVoteAlly = !!theirTargets && [...theirTargets].some((t) => t !== facts.me)

      let v = 0
      v += 18 * Math.min(atkMe, 3) // attacks me -> remove the threat
      v += 10 * wantOut // others already want them out -> vote lands
      v += 12 * (noClaim(facts, id) ? 1 : 0) // no identity -> easy to sell as wolf
      v += 8 * Math.min(accused, 3) // table already pressures them
      v -= 30 * (credibleGod ? 1 : 0) // clean god claim is hard to break
      v -= 18 * (isHunter ? 1 : 0) // exiling a real hunter = gun
      v -= 16 * (isVoteAlly ? 1 : 0) // keep willing co-voters as allies
      return { id, value: v }
    })
    .sort((a, b) => b.value - a.value)
}

function rankTownVote(facts: DerivedFacts, map: Map<number, Player>): Scored[] {
  return targetable(facts)
    .map((id) => {
      const p = map.get(id)!
      const accused = facts.accusedByCount.get(id) ?? 0
      let v = p.scores.wolf
      v += accused >= 2 ? 8 : 0
      v += facts.verifiedBad.has(id) ? 35 : 0
      v -= facts.verifiedGood.has(id) ? 60 : 0
      v -= hasCredibleGodClaim(facts, id) ? 16 : 0
      return { id, value: v }
    })
    .sort((a, b) => b.value - a.value)
}

// ---------------------------------------------------------------------------
// Text builders — wolf perspective
// ---------------------------------------------------------------------------

function findCredibleGodAlly(facts: DerivedFacts, target: number): { id: number; role: Role } | null {
  for (const id of targetable(facts)) {
    if (id === target) continue
    const role = hasCredibleGodClaim(facts, id)
    if (role && wantsOut(facts, id, target)) return { id, role }
  }
  // fallback: any credible god (not the target) even if not yet committed to vote
  for (const id of targetable(facts)) {
    if (id === target) continue
    const role = hasCredibleGodClaim(facts, id)
    if (role) return { id, role }
  }
  return null
}

function wolfVoteReasons(facts: DerivedFacts, target: number): string[] {
  const reasons: string[] = []
  const ally = findCredibleGodAlly(facts, target)
  if (ally && wantsOut(facts, ally.id, target)) {
    reasons.push(`${ally.id} 跳${ROLE_SHORT[ally.role]}，沒人對跳`)
    reasons.push(`${ally.id} 願意投 ${target}，可以拉票`)
  } else {
    const wanters = [...(facts.wantOutBy.get(target) ?? [])]
    if (wanters.length) reasons.push(`${wanters[0]} 也想投 ${target}，可以一起帶`)
  }

  const atk = facts.attacksMe.get(target) ?? 0
  if (atk > 0 && noClaim(facts, target)) reasons.push(`${target} 沒身份，還在踩你`)
  else if (atk > 0) reasons.push(`${target} 一直在踩你`)
  else if (noClaim(facts, target)) reasons.push(`${target} 沒跳身份，最好帶`)
  else reasons.push(`${target} 比較好說服大家一起投`)

  return reasons.slice(0, 3)
}

function wolfForbidden(facts: DerivedFacts, target: number): string[] {
  const lines: string[] = []
  for (const id of targetable(facts)) {
    if (id === target) continue
    const role = hasCredibleGodClaim(facts, id)
    if (role) {
      lines.push(`不要再硬打 ${id} 是假${ROLE_LABEL[role]}`)
      if (role === 'hunter') lines.push(`不要逼 ${id} 開槍帶你`)
      break
    }
  }
  if (lines.length === 0) lines.push('不要急著自爆，先穩住節奏')
  return lines.slice(0, 2)
}

function wolfRisks(facts: DerivedFacts, target: number): string[] {
  const risks: string[] = []
  for (const id of targetable(facts)) {
    if (hasCredibleGodClaim(facts, id) === 'hunter' && id !== target) {
      risks.push(`${id} 若真是獵人，硬打會被開槍帶走`)
      break
    }
  }
  risks.push(`票數要夠，${target} 可能回頭咬你`)
  return risks.slice(0, 2)
}

function wolfSpeech(facts: DerivedFacts, target: number) {
  const ally = findCredibleGodAlly(facts, target)
  let shortScript: string
  let backupScript: string | undefined
  if (ally) {
    shortScript = `${ally.id} 拍${ROLE_SHORT[ally.role]}我先放，前面懷疑你是看節奏，我不硬出${ROLE_LABEL[ally.role]}。${target} 一直踩我卻說不清楚我哪裡像狼，這票我改投 ${target}。`
    backupScript = `要是有人對跳${ROLE_LABEL[ally.role]}，我再回頭看 ${ally.id}。`
  } else {
    shortScript = `${target} 的發言問題最多，我這票投 ${target}，希望大家一起穩一手。`
    backupScript = `如果有人給 ${target} 洗白，再聽他怎麼解釋。`
  }
  return {
    goal: `把票集中到 ${target}，放掉壓不動的人`,
    angle: ally ? `順 ${ally.id} 的身份，一起投 ${target}` : `把 ${target} 的疑點講清楚`,
    shortScript,
    backupScript,
  }
}

// ---------------------------------------------------------------------------
// Text builders — town perspective
// ---------------------------------------------------------------------------

function townVoteReasons(facts: DerivedFacts, map: Map<number, Player>, target: number): string[] {
  const reasons: string[] = []
  if (facts.verifiedBad.has(target)) reasons.push(`預言家查殺 ${target}`)
  const accused = facts.accusedByCount.get(target) ?? 0
  if (accused >= 2) reasons.push(`好幾個人都在踩 ${target}`)
  const atkMe = facts.attacksMe.get(target) ?? 0
  if (atkMe > 0) reasons.push(`${target} 一直踩你卻說不清楚`)
  const p = map.get(target)
  if (p?.tags.includes('踩好人')) reasons.push(`${target} 在幫狼踩好人`)
  if (reasons.length === 0) {
    reasons.push(`${target} 的發言最像狼`)
    reasons.push(`${target} 沒給出有用的訊息`)
  }
  return reasons.slice(0, 3)
}

function townForbidden(facts: DerivedFacts): string[] {
  const lines: string[] = []
  if (facts.trustedSeer !== null) lines.push(`不要踩 ${facts.trustedSeer} 預言家`)
  for (const id of targetable(facts)) {
    if (facts.verifiedGood.has(id)) {
      lines.push(`不要投金水 ${id}`)
      break
    }
  }
  if (lines.length === 0) lines.push('不要沒證據就空踩')
  return lines.slice(0, 2)
}

function townRisks(facts: DerivedFacts, target: number): string[] {
  const risks: string[] = []
  if (!facts.verifiedBad.has(target)) risks.push(`如果 ${target} 是好人，狼今晚會偷笑`)
  if (hasCredibleGodClaim(facts, target) === 'hunter') risks.push(`${target} 跳獵，票出可能被開槍`)
  if (risks.length === 0) risks.push('小心狼順著你的票偷帶節奏')
  return risks.slice(0, 2)
}

function townSpeech(facts: DerivedFacts, target: number, reasons: string[]) {
  const lead = facts.verifiedBad.has(target) ? '跟著預言家的查殺走' : `把 ${target} 的問題講清楚`
  return {
    goal: `帶大家把票投到 ${target}`,
    angle: lead,
    shortScript: `我這票投 ${target}。${reasons[0] ?? ''}${reasons[1] ? '，而且' + reasons[1] : ''}。希望大家一起，別給狼喘息。`,
    backupScript: `如果有人保 ${target}，請他說清楚理由再投。`,
  }
}

// ---------------------------------------------------------------------------
// Night — wolf kill
// ---------------------------------------------------------------------------

function rankKill(facts: DerivedFacts, map: Map<number, Player>): Scored[] {
  return targetable(facts)
    .map((id) => ({ id, value: map.get(id)!.scores.killValue }))
    .sort((a, b) => b.value - a.value)
}

// ---------------------------------------------------------------------------
// Player ranking + advanced notes
// ---------------------------------------------------------------------------

function buildRanking(facts: DerivedFacts, players: Player[]) {
  const cands = players.filter((p) => p.alive && !p.isMe && !facts.knownWolves.has(p.id))
  const top = (sel: (p: Player) => number, n = 4) =>
    [...cands].sort((a, b) => sel(b) - sel(a)).slice(0, n).map((p) => p.id)
  return {
    wolfCandidates: top((p) => p.scores.wolf),
    townLeans: top((p) => p.scores.town),
    powerRoleLeans: top((p) => Math.max(p.scores.seer, p.scores.witch, p.scores.hunter)),
    pushTargets: top((p) => p.scores.pushValue),
    killTargets: top((p) => p.scores.killValue),
  }
}

function buildAdvancedNotes(facts: DerivedFacts): string[] {
  const notes: string[] = []
  facts.contestedGodRoles.forEach((role) => {
    const who = (facts.godClaimants.get(role) ?? []).join(' / ')
    notes.push(`${ROLE_LABEL[role]}對跳：${who}，其中必有一狼`)
  })
  if (facts.totalGodClaims > 3) {
    notes.push(`場上身份太多（${facts.totalGodClaims} 個），至少一狼在其中`)
  }
  if (facts.verifiedBad.size > 0) {
    notes.push(`查殺：${[...facts.verifiedBad].join('、')}`)
  }
  if (facts.verifiedGood.size > 0) {
    notes.push(`金水：${[...facts.verifiedGood].join('、')}`)
  }
  const knownWolfList = [...facts.knownWolves].filter((id) => id !== facts.me)
  if (facts.myTeam === 'wolf' && knownWolfList.length > 0) {
    notes.push(`你的狼隊友：${knownWolfList.join('、')}`)
  }
  if (notes.length === 0) notes.push('資訊還少，先靠發言與站隊判斷')
  return notes
}

// ---------------------------------------------------------------------------
// Orchestrator
// ---------------------------------------------------------------------------

export function buildAnalysis(state: GameState, facts: DerivedFacts, players: Player[]): AnalysisResult {
  const map = byId(players)
  const ranking = buildRanking(facts, players)
  const advanced = {
    notes: buildAdvancedNotes(facts),
    scores: Object.fromEntries(players.map((p) => [p.id, p.scores])),
  }

  const cands = targetable(facts)

  // Terminal / setup states.
  if (state.phase === 'setup' || state.phase === 'ended' || cands.length === 0) {
    return {
      recommendation: { action: 'wait', confidence: 0.4, headline: '等待開始' },
      reasonChain: ['遊戲尚未進入可操作階段'],
      risks: [],
      forbiddenLines: [],
      speechStrategy: { goal: '準備好身份與規則', angle: '先看局面', shortScript: '先聽第一輪發言。' },
      playerRanking: ranking,
      advanced,
    }
  }

  // No events yet -> opening guidance.
  if (state.events.length === 0 && state.phase === 'day') {
    const wolf = facts.myTeam === 'wolf'
    return {
      recommendation: {
        action: 'speak',
        confidence: 0.45,
        headline: wolf ? '穩住，別急著起飛' : '先聽發言再站隊',
      },
      reasonChain: wolf
        ? ['第一輪先別暴露', '記住誰跳預言家', '想好要保誰、踩誰']
        : ['先標記跳預言家的人', '看誰在帶風向', '別第一個盲踩'],
      risks: wolf ? ['太早起飛容易被抓'] : ['盲目跟票會被狼利用'],
      forbiddenLines: wolf ? ['不要硬充預言家'] : ['不要沒理由就開火'],
      speechStrategy: {
        goal: wolf ? '低調收集資訊' : '聽出誰最像狼',
        angle: '觀察站隊',
        shortScript: wolf
          ? '我先聽大家發言，等預言家跳出來再表態。'
          : '我先聽，標記跳預言家的人和帶節奏的人，再決定投誰。',
      },
      playerRanking: ranking,
      advanced,
    }
  }

  // Night — wolf kill.
  if (state.phase === 'night' && facts.myTeam === 'wolf') {
    const ranked = rankKill(facts, map)
    const target = ranked[0]?.id
    const keep = ranked[ranked.length - 1]?.id
    const conf = confidenceFrom(ranked[0]?.value ?? 0, ranked[1]?.value ?? 0)
    const reasons: string[] = []
    if (target !== undefined) {
      const role = hasCredibleGodClaim(facts, target)
      if (role) reasons.push(`${target} 跳${ROLE_LABEL[role]}，是大威脅`)
      else if (facts.verifiedGood.has(target)) reasons.push(`${target} 是金水，留著難帶`)
      else reasons.push(`${target} 像強好人，先刀`)
    }
    if (keep !== undefined && keep !== target) reasons.push(`${keep} 偏弱，可以留著當踩點`)
    reasons.push('別刀已經被你帶歪的坑')
    return {
      recommendation: {
        action: 'kill',
        target,
        confidence: conf,
        headline: target !== undefined ? `今晚刀 ${target}` : '今晚先空刀',
      },
      reasonChain: reasons.slice(0, 3),
      risks: [
        '小心女巫解藥，刀預言家可能被救',
        target !== undefined && hasCredibleGodClaim(facts, target) === 'hunter'
          ? '硬刀獵人會被開槍反殺，優先預言家'
          : '留意女巫解藥與獵人反殺',
      ].slice(0, 2),
      forbiddenLines: ['不要自刀，除非要做身份', '不要刀掉好用的踩點'],
      speechStrategy: {
        goal: '刀掉最強的好人，保住踩點',
        angle: '優先預言家 > 女巫 > 強民',
        shortScript: target !== undefined ? `今晚統一刀 ${target}。` : '今晚先空一手，看場上反應。',
      },
      playerRanking: ranking,
      advanced,
    }
  }

  // Night — witch guidance.
  if (state.phase === 'night' && state.myRole === 'witch') {
    return {
      recommendation: { action: 'wait', confidence: 0.5, headline: '看刀口再決定' },
      reasonChain: ['先看今晚誰被刀', '解藥留給關鍵好人', '毒藥別亂開'],
      risks: ['毒錯好人等於幫狼', '同晚救又毒要小心節奏'],
      forbiddenLines: ['第一晚通常別自救', '沒把握不要盲毒'],
      speechStrategy: {
        goal: '把藥用在刀口上',
        angle: '救關鍵好人、毒實錘狼',
        shortScript: '先確認刀口，再決定救或毒。',
      },
      playerRanking: ranking,
      advanced,
    }
  }

  // Night — any other (town, non-witch) role: just observe.
  if (state.phase === 'night') {
    return {
      recommendation: { action: 'wait', confidence: 0.5, headline: '夜晚先觀察' },
      reasonChain: ['記住今晚誰死了', '想好明天要跟誰的票', '你是好人，先求安全'],
      risks: ['別太早暴露自己是關鍵神'],
      forbiddenLines: ['天亮前先別亂站隊'],
      speechStrategy: {
        goal: '記錄刀口與訊息',
        angle: '等天亮再表態',
        shortScript: '先記住今晚死誰，明天再決定跟誰的票。',
      },
      playerRanking: ranking,
      advanced,
    }
  }

  // Day / vote — pick a target.
  const wolf = facts.myTeam === 'wolf'
  const ranked = wolf ? rankWolfVote(facts) : rankTownVote(facts, map)
  const best = ranked[0]
  const target = best?.id
  const conf = confidenceFrom(best?.value ?? 0, ranked[1]?.value ?? 0)

  if (target === undefined) {
    return {
      recommendation: { action: 'wait', confidence: 0.4, headline: '再看看' },
      reasonChain: ['暫時沒有明確目標'],
      risks: [],
      forbiddenLines: [],
      speechStrategy: { goal: '收集更多資訊', angle: '聽發言', shortScript: '先聽，等更多訊息。' },
      playerRanking: ranking,
      advanced,
    }
  }

  const reasonChain = wolf ? wolfVoteReasons(facts, target) : townVoteReasons(facts, map, target)
  const risks = wolf ? wolfRisks(facts, target) : townRisks(facts, target)
  const forbiddenLines = wolf ? wolfForbidden(facts, target) : townForbidden(facts)
  const speechStrategy = wolf ? wolfSpeech(facts, target) : townSpeech(facts, target, reasonChain)

  return {
    recommendation: {
      action: 'vote',
      target,
      confidence: conf,
      headline: `建議投 ${target}`,
    },
    reasonChain,
    risks,
    forbiddenLines,
    speechStrategy,
    playerRanking: ranking,
    advanced,
  }
}
