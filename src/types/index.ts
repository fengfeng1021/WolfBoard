// ---------------------------------------------------------------------------
// WolfBoard core domain types
// ---------------------------------------------------------------------------

export type Role =
  | 'werewolf'
  | 'seer'
  | 'witch'
  | 'hunter'
  | 'villager'
  | 'unknown'

export type Team = 'unknown' | 'town' | 'wolf'

export type Phase = 'setup' | 'day' | 'vote' | 'night' | 'ended'

export type BoardId = '9-standard'

/** Strength of a recorded claim / action — lets the engine weight signals. */
export type Strength = 'weak' | 'normal' | 'strong'

/** Every score dimension the engine tracks per player. */
export interface PlayerScores {
  /** Likelihood this player is a wolf (from my seat's perspective). */
  wolf: number
  /** Likelihood this player is on the town side. */
  town: number
  seer: number
  witch: number
  hunter: number
  /** How good a target this player is to push for exile. */
  pushValue: number
  /** How good a night-kill target this player is (wolf perspective). */
  killValue: number
  /** How persuadable this player is toward my vote. */
  persuadeValue: number
  /** How dangerous this player is to me right now. */
  dangerValue: number
}

export interface Player {
  id: number
  alive: boolean
  isMe: boolean
  /** Role I privately *know* (e.g. my own role, or my wolf partners). */
  knownRole?: Role
  /** Role this player has publicly claimed. */
  claimRole?: Role
  team?: Team
  tags: string[]
  scores: PlayerScores
}

export type EventType =
  | 'accuse'
  | 'protect'
  | 'suspect'
  | 'want_vote'
  | 'claim_role'
  | 'seer_check_good'
  | 'seer_check_bad'
  | 'witch_save'
  | 'witch_poison'
  | 'wolf_kill'
  | 'vote'
  | 'exile'
  | 'death'
  | 'gun'
  | 'abstain'

export type Actor = number | 'system' | 'wolves' | 'witch' | 'hunter'

export interface GameEvent {
  id: string
  day: number
  phase: 'day' | 'night' | 'vote'
  actor?: Actor
  target?: number
  type: EventType
  roleClaim?: Role
  strength?: Strength
  note?: string
  createdAt: number
}

export interface Rules {
  hiddenRoles: boolean
  witchCanSelfSaveFirstNight: boolean
  hunterCanShootWhenPoisoned: boolean
  allowWolfSelfKill: boolean
}

export interface GameState {
  id: string
  playerCount: number
  board: BoardId
  myNumber: number
  myRole: Role
  wolfPartners: number[]
  day: number
  phase: Phase
  currentSpeaker?: number
  players: Player[]
  events: GameEvent[]
  rules: Rules
  /** UI preference: reduce / disable heavy animation. */
  performanceMode: boolean
  createdAt: number
  updatedAt: number
}

// ---------------------------------------------------------------------------
// Engine output
// ---------------------------------------------------------------------------

export type RecommendedAction = 'vote' | 'kill' | 'speak' | 'wait'

export interface AnalysisResult {
  recommendation: {
    action: RecommendedAction
    target?: number
    /** 0..1 */
    confidence: number
    /** Short, beginner-friendly headline, e.g. "建議投 9". */
    headline: string
  }
  reasonChain: string[]
  risks: string[]
  forbiddenLines: string[]
  speechStrategy: {
    goal: string
    angle: string
    shortScript: string
    backupScript?: string
  }
  playerRanking: {
    wolfCandidates: number[]
    townLeans: number[]
    powerRoleLeans: number[]
    pushTargets: number[]
    killTargets: number[]
  }
  /** Advanced, expandable detail — never shown on the main glance view. */
  advanced: {
    notes: string[]
    scores: Record<number, PlayerScores>
  }
}
