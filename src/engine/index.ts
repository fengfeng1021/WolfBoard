import type { AnalysisResult, GameState, Player } from '../types'
import { deriveFacts, type DerivedFacts } from './derive'
import { scorePlayers } from './score'
import { buildAnalysis } from './recommend'

export interface BoardAnalysis {
  facts: DerivedFacts
  players: Player[]
  analysis: AnalysisResult
}

/**
 * Full pipeline: derive facts -> score players -> build the strategy output.
 * Returns the scored players too so the UI can render per-player tags/scores.
 */
export function analyzeBoard(state: GameState): BoardAnalysis {
  const facts = deriveFacts(state)
  const players = scorePlayers(state, facts)
  const analysis = buildAnalysis(state, facts, players)
  return { facts, players, analysis }
}

/** Convenience: just the strategy output. */
export function analyze(state: GameState): AnalysisResult {
  return analyzeBoard(state).analysis
}

export { deriveFacts } from './derive'
export { scorePlayers } from './score'
export * from './factory'
export type { DerivedFacts } from './derive'
