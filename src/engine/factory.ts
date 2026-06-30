import type {
  BoardId,
  GameEvent,
  GameState,
  Player,
  PlayerScores,
  Role,
  Rules,
} from '../types'
import { BOARDS } from '../data/board'

export function neutralScores(): PlayerScores {
  return {
    wolf: 30,
    town: 30,
    seer: 5,
    witch: 5,
    hunter: 5,
    pushValue: 20,
    killValue: 20,
    persuadeValue: 20,
    dangerValue: 0,
  }
}

export function createPlayer(id: number, isMe = false): Player {
  return {
    id,
    alive: true,
    isMe,
    tags: [],
    team: 'unknown',
    scores: neutralScores(),
  }
}

export const DEFAULT_RULES: Rules = {
  hiddenRoles: true,
  witchCanSelfSaveFirstNight: false,
  hunterCanShootWhenPoisoned: false,
  allowWolfSelfKill: true,
}

export interface NewGameConfig {
  board: BoardId
  myNumber: number
  myRole: Role
  wolfPartners: number[]
  rules: Rules
  /** Stable timestamp + id supplied by the caller (browser / test). */
  now: number
  id: string
  performanceMode?: boolean
}

export function createGameState(config: NewGameConfig): GameState {
  const board = BOARDS[config.board]
  const players: Player[] = []
  for (let i = 1; i <= board.playerCount; i++) {
    const isMe = i === config.myNumber
    const p = createPlayer(i, isMe)
    if (isMe) {
      p.knownRole = config.myRole
      p.team = config.myRole === 'werewolf' ? 'wolf' : 'town'
    }
    if (config.myRole === 'werewolf' && config.wolfPartners.includes(i)) {
      p.knownRole = 'werewolf'
      p.team = 'wolf'
    }
    players.push(p)
  }
  return {
    id: config.id,
    playerCount: board.playerCount,
    board: config.board,
    myNumber: config.myNumber,
    myRole: config.myRole,
    wolfPartners: config.myRole === 'werewolf' ? [...config.wolfPartners] : [],
    day: 1,
    phase: 'day',
    currentSpeaker: undefined,
    players,
    events: [],
    rules: config.rules,
    performanceMode: config.performanceMode ?? false,
    createdAt: config.now,
    updatedAt: config.now,
  }
}

let eventSeq = 0

/** Create a fully-formed GameEvent. id/createdAt may be injected for determinism. */
export function makeEvent(
  partial: Omit<GameEvent, 'id' | 'createdAt'> & { id?: string; createdAt?: number },
): GameEvent {
  eventSeq += 1
  return {
    id: partial.id ?? `evt_${partial.createdAt ?? eventSeq}_${eventSeq}`,
    createdAt: partial.createdAt ?? eventSeq,
    day: partial.day,
    phase: partial.phase,
    actor: partial.actor,
    target: partial.target,
    type: partial.type,
    roleClaim: partial.roleClaim,
    strength: partial.strength,
    note: partial.note,
  }
}
