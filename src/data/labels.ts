import type { EventType, Phase, Role, Team } from '../types'

export const ROLE_LABEL: Record<Role, string> = {
  werewolf: '狼人',
  seer: '預言家',
  witch: '女巫',
  hunter: '獵人',
  villager: '平民',
  unknown: '未知',
}

export const ROLE_SHORT: Record<Role, string> = {
  werewolf: '狼',
  seer: '預',
  witch: '巫',
  hunter: '獵',
  villager: '民',
  unknown: '?',
}

/** God (power) roles, used for "too many claims" constraints. */
export const GOD_ROLES: Role[] = ['seer', 'witch', 'hunter']

export const PHASE_LABEL: Record<Phase, string> = {
  setup: '準備中',
  day: '白天發言',
  vote: '投票',
  night: '夜晚',
  ended: '已結束',
}

export const TEAM_LABEL: Record<Team, string> = {
  unknown: '未知',
  town: '好人',
  wolf: '狼隊',
}

/** Player-facing label for each recordable action. */
export const EVENT_LABEL: Record<EventType, string> = {
  accuse: '指控',
  protect: '保護',
  suspect: '懷疑',
  want_vote: '想投',
  claim_role: '跳身份',
  seer_check_good: '驗金水',
  seer_check_bad: '驗查殺',
  witch_save: '女巫救',
  witch_poison: '女巫毒',
  wolf_kill: '狼刀',
  vote: '投票',
  exile: '出局',
  death: '死亡',
  gun: '開槍',
  abstain: '棄票',
}

/** A one-glyph icon-ish marker for the timeline / tokens. */
export const EVENT_ICON: Record<EventType, string> = {
  accuse: '⚔',
  protect: '🛡',
  suspect: '❓',
  want_vote: '🗳',
  claim_role: '🪪',
  seer_check_good: '✓',
  seer_check_bad: '✗',
  witch_save: '＋',
  witch_poison: '☠',
  wolf_kill: '🔪',
  vote: '🗳',
  exile: '⬇',
  death: '💀',
  gun: '🔫',
  abstain: '–',
}

export interface ActionDef {
  type: EventType
  label: string
  hint: string
  /** Visual tone for the action area. */
  tone: 'danger' | 'safe' | 'primary' | 'god' | 'neutral'
  /** Does this action target another player? */
  needsTarget: boolean
  /** Some actions carry a claimed role (claim_role). */
  needsRoleClaim?: boolean
  phases: Phase[]
}

/**
 * Day-phase action areas — the core "tap speaker, tap action, tap target" flow.
 * Ordered by how often they're used so the most common sit first (reachable by thumb).
 */
export const DAY_ACTIONS: ActionDef[] = [
  { type: 'accuse', label: '指控', hint: '說某人是狼', tone: 'danger', needsTarget: true, phases: ['day'] },
  { type: 'suspect', label: '懷疑', hint: '覺得某人可疑', tone: 'neutral', needsTarget: true, phases: ['day'] },
  { type: 'want_vote', label: '想投', hint: '想票出某人', tone: 'primary', needsTarget: true, phases: ['day'] },
  { type: 'protect', label: '保護', hint: '幫某人說話', tone: 'safe', needsTarget: true, phases: ['day'] },
  { type: 'claim_role', label: '跳身份', hint: '自報身份', tone: 'god', needsTarget: false, needsRoleClaim: true, phases: ['day'] },
  { type: 'seer_check_good', label: '報金水', hint: '驗某人是好人', tone: 'safe', needsTarget: true, phases: ['day'] },
  { type: 'seer_check_bad', label: '報查殺', hint: '驗某人是狼', tone: 'danger', needsTarget: true, phases: ['day'] },
]

export const ROLE_TONE: Record<Role, string> = {
  werewolf: 'text-danger',
  seer: 'text-god',
  witch: 'text-god',
  hunter: 'text-god',
  villager: 'text-ink',
  unknown: 'text-muted',
}
