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

/** A single grounded reference back to an event or derived fact. */
export interface EvidenceRef {
  eventId?: string
  label: string
}

/**
 * One line of generated speech with its evidence audit.
 * `fact` lines assert something about another player and MUST carry evidence.
 * `intent` lines only describe my own plan and need no evidence.
 */
export interface GroundedLine {
  text: string
  kind: 'fact' | 'intent'
  evidence: EvidenceRef[]
}

export type Stance = 'attack' | 'protect' | 'none'

export type CardTag =
  | 'ally'
  | 'checkedWolf'
  | 'checkedGood'
  | 'counterclaim'
  | 'confirmedGod'
  | 'highRisk'
  | 'hardToPush'
  | 'silent'
  | 'attacksMe'
  | null

/** Everything needed to understand a player at a glance — all grounded. */
export interface CardView {
  id: number
  alive: boolean
  isMe: boolean
  knownRole?: Role
  claimRole?: Role
  /** Stance of this player toward ME (grounded in accuse/protect events). */
  stanceToMe: Stance
  /** This player's current vote (or want-vote) target, if recorded. */
  voteTarget?: number
  voteKind?: 'vote' | 'want'
  /** How many living players pressure this player (被踩). */
  pressuredBy: number
  /** How many living players defend this player (被保). */
  protectedByCount: number
  /** Posterior probability this player is a wolf, from my seat. 0..1. */
  wolfProb: number
  tag: CardTag
  tagLabel?: string
  /** Shortened description of this player's last key event. */
  lastEvent?: string
}

/** One evaluated candidate action (Layer 3). */
export interface ActionEval {
  kind: 'wait' | 'vote' | 'push' | 'defend' | 'follow' | 'avoid' | 'kill' | 'counterclaim' | 'neutral'
  target?: number
  label: string
  /** 0..1 expected benefit if assumptions hold. */
  benefit: number
  /** 0..1 risk / downside. */
  risk: number
  /** benefit - risk, used for ranking. */
  net: number
  assumptions: string[]
  whatWouldChange: string[]
  tooEarly: boolean
}

/** Summary of the possible-world reasoning (Layer 2). */
export interface WorldsSummary {
  /** Worlds enumerated before constraint filtering. */
  considered: number
  /** Worlds that survived the hard constraints. */
  feasible: number
  /** Per-player posterior wolf probability (0..1). */
  wolfProb: Record<number, number>
  /** Most probable wolf teams. */
  topWolfTeams: { team: number[]; prob: number }[]
  contradictions: string[]
  missingEvidence: string[]
  /** Engine self-classification, e.g. "Level 2.5 — constraint-aware hypothesis". */
  level: string
}

export interface AnalysisResult {
  recommendation: {
    action: RecommendedAction
    target?: number
    /** 0..1 */
    confidence: number
    /** Short, beginner-friendly headline, e.g. "建議投 9" or "先聽完，暫不定票". */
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
    /** Per-line evidence audit for the script. */
    lines: GroundedLine[]
  }
  playerRanking: {
    wolfCandidates: number[]
    townLeans: number[]
    powerRoleLeans: number[]
    pushTargets: number[]
    killTargets: number[]
  }
  /** Per-player glance cards (grounded). */
  cards: CardView[]
  /** Evaluated candidate actions (Layer 3). */
  actions: ActionEval[]
  /** Possible-world reasoning summary (Layer 2). */
  worlds: WorldsSummary
  /** Advanced, expandable detail — never shown on the main glance view. */
  advanced: {
    notes: string[]
    scores: Record<number, PlayerScores>
  }
}
