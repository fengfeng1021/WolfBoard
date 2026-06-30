import type {
  ActionEval,
  AnalysisResult,
  GameState,
  Player,
  RecommendedAction,
  WorldsSummary,
} from '../types'
import { ROLE_LABEL } from '../data/labels'
import type { DerivedFacts } from './derive'
import type { Posterior } from './worlds'
import { buildCards } from './cards'
import { findContradictions, findMissingEvidence } from './constraints'
import { credibleGodClaim, evaluateActions, type Decision } from './actions'
import { buildSpeech } from './speech'

const ENGINE_LEVEL = 'Level 2.5 — 約束 + 假設世界 + 行動評估 + 證據綁定'

function targetable(facts: DerivedFacts): number[] {
  return facts.alive.filter((id) => id !== facts.me && !facts.knownWolves.has(id))
}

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

function worldsSummary(
  posterior: Posterior,
  contradictions: string[],
  missingEvidence: string[],
): WorldsSummary {
  return {
    considered: posterior.considered,
    feasible: posterior.feasible,
    wolfProb: Object.fromEntries([...posterior.wolfProb].map(([k, v]) => [k, Number(v.toFixed(3))])),
    topWolfTeams: posterior.topWolfTeams.map((t) => ({ team: t.team, prob: Number(t.prob.toFixed(3)) })),
    contradictions,
    missingEvidence,
    level: ENGINE_LEVEL,
  }
}

// --- night (wolf kill) ------------------------------------------------------
function rankKill(facts: DerivedFacts, players: Player[]): number[] {
  return players
    .filter((p) => p.alive && !p.isMe && !facts.knownWolves.has(p.id))
    .sort((a, b) => b.scores.killValue - a.scores.killValue)
    .map((p) => p.id)
}

export function buildAnalysis(
  state: GameState,
  facts: DerivedFacts,
  posterior: Posterior,
  players: Player[],
): AnalysisResult {
  const cards = buildCards(state, facts, posterior)
  const contradictions = findContradictions(facts, posterior)
  const missingEvidence = findMissingEvidence(state, facts)
  const ranking = buildRanking(facts, players)
  const worlds = worldsSummary(posterior, contradictions, missingEvidence)
  const advanced = {
    notes: [...contradictions, ...missingEvidence],
    scores: Object.fromEntries(players.map((p) => [p.id, p.scores])),
  }

  const base = { playerRanking: ranking, cards, worlds, advanced }

  // ----- terminal / setup ---------------------------------------------------
  if (state.phase === 'setup' || state.phase === 'ended' || targetable(facts).length === 0) {
    return {
      recommendation: { action: 'wait', confidence: 0.5, headline: '等待開始' },
      reasonChain: ['遊戲尚未進入可操作階段'],
      risks: [],
      forbiddenLines: [],
      speechStrategy: { goal: '準備好身份與規則', angle: '先看局面', shortScript: '先聽第一輪發言。', lines: [] },
      actions: [],
      ...base,
    }
  }

  // ----- night: wolf kill ---------------------------------------------------
  if (state.phase === 'night' && facts.myTeam === 'wolf') {
    const ranked = rankKill(facts, players)
    const target = ranked[0]
    const keep = ranked[ranked.length - 1]
    const reasons: string[] = []
    if (target !== undefined) {
      const role = credibleGodClaim(facts, target)
      if (role) reasons.push(`${target} 跳${ROLE_LABEL[role]}，是大威脅`)
      else if (facts.verifiedGood.has(target)) reasons.push(`${target} 是金水，留著難帶`)
      else reasons.push(`${target} 比較像強好人，先刀`)
    }
    if (keep !== undefined && keep !== target) reasons.push(`${keep} 偏弱，可以留著當踩點`)
    const actions: ActionEval[] = ranked.slice(0, 3).map((id) => ({
      kind: 'kill',
      target: id,
      label: `刀 ${id}`,
      benefit: (players.find((p) => p.id === id)?.scores.killValue ?? 0) / 100,
      risk: credibleGodClaim(facts, id) === 'hunter' ? 0.4 : 0.2,
      net: 0,
      assumptions: [],
      whatWouldChange: ['若女巫還有解藥'],
      tooEarly: false,
    }))
    return {
      recommendation: {
        action: 'kill',
        target,
        confidence: 0.55,
        headline: target !== undefined ? `今晚刀 ${target}` : '今晚先空刀',
      },
      reasonChain: reasons.slice(0, 3),
      risks: ['小心女巫解藥，刀預言家可能被救', '優先預言家 > 女巫 > 強民'],
      forbiddenLines: ['不要自刀，除非要做身份', '不要刀掉好用的踩點'],
      speechStrategy: {
        goal: '刀掉最強的好人，保住踩點',
        angle: '優先預言家 > 女巫 > 強民',
        shortScript: target !== undefined ? `今晚統一刀 ${target}。` : '今晚先空一手，看反應。',
        lines: [],
      },
      actions,
      ...base,
    }
  }

  // ----- night: town (observe) ---------------------------------------------
  if (state.phase === 'night') {
    return {
      recommendation: { action: 'wait', confidence: 0.55, headline: '夜晚先觀察' },
      reasonChain: ['記住今晚誰死了', '想好明天要跟誰的票', '你是好人，先求安全'],
      risks: ['別太早暴露自己是關鍵神'],
      forbiddenLines: ['天亮前先別亂站隊'],
      speechStrategy: {
        goal: '記錄刀口與訊息',
        angle: '等天亮再表態',
        shortScript: '先記住今晚死誰，明天再決定跟誰的票。',
        lines: [],
      },
      actions: [],
      ...base,
    }
  }

  // ----- day / vote: action evaluation -> grounded speech -------------------
  const { actions, decision } = evaluateActions(facts, posterior)
  const speech = buildSpeech(state, facts, posterior, decision)
  const action: RecommendedAction = decision.action
  const wolf = facts.myTeam === 'wolf'

  const headline =
    action === 'vote' && decision.target !== undefined
      ? `建議投 ${decision.target}`
      : wolf
        ? '先聽完，別急著帶票'
        : '先聽完，暫不定票'

  return {
    recommendation: {
      action,
      target: decision.target,
      confidence: decision.confidence,
      headline,
    },
    reasonChain: speech.reasonChain,
    risks: speech.risks,
    forbiddenLines: speech.forbiddenLines,
    speechStrategy: {
      goal: speech.goal,
      angle: speech.angle,
      shortScript: speech.shortScript,
      backupScript: speech.backupScript,
      lines: speech.lines,
    },
    actions,
    ...base,
  }
}

export type { Decision }
