import type { AnalysisResult, GameState, Player } from '../types'
import { deriveFacts, type DerivedFacts } from './derive'
import { computePosterior, type Posterior } from './worlds'
import { scorePlayers } from './score'
import { buildAnalysis } from './recommend'

export interface BoardAnalysis {
  facts: DerivedFacts
  posterior: Posterior
  players: Player[]
  analysis: AnalysisResult
}

/**
 * Full pipeline: derive facts -> enumerate possible worlds (posterior) ->
 * score players from the posterior -> evaluate actions -> grounded output.
 */
export function analyzeBoard(state: GameState): BoardAnalysis {
  const facts = deriveFacts(state)
  const posterior = computePosterior(state, facts)
  const players = scorePlayers(state, facts, posterior)
  const analysis = buildAnalysis(state, facts, posterior, players)
  return { facts, posterior, players, analysis }
}

/** Convenience: just the strategy output. */
export function analyze(state: GameState): AnalysisResult {
  return analyzeBoard(state).analysis
}

export { deriveFacts } from './derive'
export { computePosterior } from './worlds'
export { scorePlayers } from './score'
export { auditSpeech } from './speech'
export * from './factory'
export type { DerivedFacts } from './derive'
export type { Posterior } from './worlds'
