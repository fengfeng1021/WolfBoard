import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Actor,
  AnalysisResult,
  EventType,
  GameEvent,
  GameState,
  Phase,
  Player,
  Role,
  Rules,
  Strength,
} from '../types'
import { analyzeBoard } from '../engine'
import { createGameState, makeEvent, neutralScores, DEFAULT_RULES } from '../engine/factory'
import type { BoardId } from '../types'

const DEATH_TYPES = new Set<EventType>(['death', 'exile', 'wolf_kill', 'witch_poison', 'gun'])

const now = () => Date.now()
const genId = (): string => {
  const c = (globalThis as { crypto?: Crypto }).crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  return `e_${Date.now()}_${Math.floor(Math.random() * 1e6)}`
}

/** Reset alive/claim and replay event side effects so state is always derivable. */
function replaySideEffects(players: Player[], events: GameEvent[]): Player[] {
  const fresh = players.map((p) => ({
    ...p,
    alive: true,
    claimRole: undefined as Role | undefined,
    tags: [],
    scores: neutralScores(),
  }))
  const map = new Map<number, Player>()
  fresh.forEach((p) => map.set(p.id, p))
  for (const e of events) {
    if (DEATH_TYPES.has(e.type) && typeof e.target === 'number') {
      const t = map.get(e.target)
      if (t) t.alive = false
    }
    if (e.type === 'claim_role' && typeof e.actor === 'number' && e.roleClaim) {
      const a = map.get(e.actor)
      if (a) a.claimRole = e.roleClaim
    }
  }
  return fresh
}

function eventPhase(phase: Phase): GameEvent['phase'] {
  if (phase === 'night') return 'night'
  if (phase === 'vote') return 'vote'
  return 'day'
}

export interface RecordInput {
  type: EventType
  actor?: Actor
  target?: number
  roleClaim?: Role
  strength?: Strength
  note?: string
  phase?: GameEvent['phase']
  day?: number
}

export interface NewGameInput {
  board: BoardId
  myNumber: number
  myRole: Role
  wolfPartners: number[]
  rules: Rules
  performanceMode?: boolean
}

interface StoreState {
  game: GameState | null
  analysis: AnalysisResult | null
  scored: Player[]

  // transient UI selection (not persisted)
  selectedPlayer: number | null
  selectedAction: EventType | null
  /** action-first mode: keep the chosen action selected after each record. */
  actionSticky: boolean
  pendingRole: Role
  lastEventId: string | null

  // lifecycle
  newGame: (input: NewGameInput) => void
  resetGame: () => void
  recompute: () => void

  // flow
  setSpeaker: (n: number | undefined) => void
  selectPlayer: (n: number | null) => void
  selectAction: (t: EventType | null) => void
  setActionSticky: (b: boolean) => void
  setPendingRole: (r: Role) => void
  goToPhase: (p: Phase) => void
  advanceDay: () => void
  setPerformanceMode: (b: boolean) => void
  setRules: (patch: Partial<Rules>) => void

  // events
  record: (input: RecordInput) => void
  castVote: (voter: number, target: number | 'abstain') => void
  removeEvent: (id: string) => void
  undoLast: () => void
}

function commit(set: (partial: Partial<StoreState>) => void, game: GameState) {
  const events = game.events
  const players = replaySideEffects(game.players, events)
  // If the current speaker died (via a death/exile/etc. event), clear it so we
  // never attribute new day events to a dead actor.
  const speaker = game.currentSpeaker
  const speakerAlive = speaker == null || players.find((p) => p.id === speaker)?.alive === true
  const g2: GameState = {
    ...game,
    players,
    currentSpeaker: speakerAlive ? speaker : undefined,
    updatedAt: now(),
  }
  const { analysis, players: scored } = analyzeBoard(g2)
  const g3: GameState = { ...g2, players: scored }
  set({ game: g3, analysis, scored })
}

export const useGameStore = create<StoreState>()(
  persist(
    (set, get) => ({
      game: null,
      analysis: null,
      scored: [],
      selectedPlayer: null,
      selectedAction: null,
      actionSticky: false,
      pendingRole: 'seer',
      lastEventId: null,

      newGame: (input) => {
        const game = createGameState({
          board: input.board,
          myNumber: input.myNumber,
          myRole: input.myRole,
          wolfPartners: input.wolfPartners,
          rules: input.rules,
          performanceMode: input.performanceMode ?? false,
          now: now(),
          id: genId(),
        })
        set({ selectedPlayer: null, selectedAction: null, lastEventId: null })
        commit(set, game)
      },

      resetGame: () => {
        set({
          game: null,
          analysis: null,
          scored: [],
          selectedPlayer: null,
          selectedAction: null,
          lastEventId: null,
        })
      },

      recompute: () => {
        const game = get().game
        if (game) commit(set, game)
      },

      setSpeaker: (n) => {
        const game = get().game
        if (!game) return
        commit(set, { ...game, currentSpeaker: n })
      },

      selectPlayer: (n) => set({ selectedPlayer: n }),
      selectAction: (t) => set({ selectedAction: t }),
      setActionSticky: (b) => set({ actionSticky: b, selectedAction: b ? get().selectedAction : null }),
      setPendingRole: (r) => set({ pendingRole: r }),

      goToPhase: (p) => {
        const game = get().game
        if (!game) return
        // Keep the current speaker across phase switches; only a new day clears it.
        commit(set, { ...game, phase: p })
      },

      advanceDay: () => {
        const game = get().game
        if (!game) return
        commit(set, { ...game, day: game.day + 1, phase: 'day', currentSpeaker: undefined })
      },

      setPerformanceMode: (b) => {
        const game = get().game
        if (!game) {
          return
        }
        commit(set, { ...game, performanceMode: b })
      },

      setRules: (patch) => {
        const game = get().game
        if (!game) return
        commit(set, { ...game, rules: { ...game.rules, ...patch } })
      },

      record: (input) => {
        const game = get().game
        if (!game) return
        const id = genId()
        const event = makeEvent({
          id,
          createdAt: now(),
          day: input.day ?? game.day,
          phase: input.phase ?? eventPhase(game.phase),
          actor: input.actor,
          target: input.target,
          type: input.type,
          roleClaim: input.roleClaim,
          strength: input.strength ?? 'normal',
          note: input.note,
        })
        const events = [...game.events, event]
        // In action-first (sticky) mode keep the action selected for rapid
        // multi-target tapping; otherwise reset the selection.
        set({
          selectedPlayer: null,
          selectedAction: get().actionSticky ? get().selectedAction : null,
          lastEventId: id,
        })
        commit(set, { ...game, events })
      },

      castVote: (voter, target) => {
        const game = get().game
        if (!game) return
        const day = game.day
        // Atomic replace: drop this voter's prior same-day vote, append the new one.
        const kept = game.events.filter(
          (e) =>
            !(
              e.day === day &&
              (e.type === 'vote' || e.type === 'abstain') &&
              e.actor === voter
            ),
        )
        const id = genId()
        const event = makeEvent({
          id,
          createdAt: now(),
          day,
          phase: 'vote',
          actor: voter,
          target: target === 'abstain' ? undefined : target,
          type: target === 'abstain' ? 'abstain' : 'vote',
          strength: 'normal',
        })
        set({ lastEventId: id })
        commit(set, { ...game, events: [...kept, event] })
      },

      removeEvent: (id) => {
        const game = get().game
        if (!game) return
        const events = game.events.filter((e) => e.id !== id)
        set({ lastEventId: null })
        commit(set, { ...game, events })
      },

      undoLast: () => {
        const game = get().game
        if (!game || game.events.length === 0) return
        const events = game.events.slice(0, -1)
        set({ lastEventId: null })
        commit(set, { ...game, events })
      },
    }),
    {
      name: 'wolfboard:game',
      partialize: (s) => ({ game: s.game }),
      onRehydrateStorage: () => (state) => {
        if (state?.game) {
          const { analysis, players } = analyzeBoard(state.game)
          state.analysis = analysis
          state.scored = players
        }
      },
    },
  ),
)

export { DEFAULT_RULES }
