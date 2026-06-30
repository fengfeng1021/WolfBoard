/* eslint-disable no-console */
// Lightweight, dependency-free test harness for the deduction engine.
// Run with: npm test  (tsx src/engine/runTests.ts)

import type { GameEvent, GameState } from '../types'
import { analyze } from './index'
import { createGameState, DEFAULT_RULES, makeEvent } from './factory'

let passed = 0
let failed = 0

function check(name: string, cond: boolean, detail = '') {
  if (cond) {
    passed += 1
    console.log(`  ✓ ${name}`)
  } else {
    failed += 1
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function section(title: string) {
  console.log(`\n${title}`)
}

function killExcept(state: GameState, aliveIds: number[]) {
  state.players.forEach((p) => {
    p.alive = aliveIds.includes(p.id)
  })
}

let seq = 0
function ev(partial: Omit<GameEvent, 'id' | 'createdAt'>): GameEvent {
  seq += 1
  return makeEvent({ ...partial, id: `t${seq}`, createdAt: seq })
}

// ---------------------------------------------------------------------------
// CRITICAL SCENARIO — final three, I'm the wolf
// ---------------------------------------------------------------------------
function criticalScenario() {
  section('CRITICAL: final three (7,8,9), I am 8 = werewolf')
  const state = createGameState({
    board: '9-standard',
    myNumber: 8,
    myRole: 'werewolf',
    wolfPartners: [],
    rules: DEFAULT_RULES,
    now: 1,
    id: 'crit',
  })
  killExcept(state, [7, 8, 9])
  state.day = 3
  state.phase = 'vote'
  state.events = [
    ev({ day: 3, phase: 'day', actor: 7, type: 'claim_role', roleClaim: 'hunter' }),
    ev({ day: 3, phase: 'day', actor: 7, target: 9, type: 'want_vote' }),
    ev({ day: 3, phase: 'day', actor: 9, target: 8, type: 'accuse' }),
  ]

  const r = analyze(state)
  const reasons = r.reasonChain.join(' | ')
  const forbidden = r.forbiddenLines.join(' | ')
  const script = r.speechStrategy.shortScript

  console.log('  headline:', r.recommendation.headline)
  console.log('  reasons:', reasons)
  console.log('  forbidden:', forbidden)
  console.log('  script:', script)

  check('recommends VOTE', r.recommendation.action === 'vote')
  check('target is 9', r.recommendation.target === 9, `got ${r.recommendation.target}`)
  check('does NOT target 7', r.recommendation.target !== 7)
  check('reason: 7 claimed hunter, no counterclaim', reasons.includes('沒人對跳') && reasons.includes('7'))
  check('reason: 7 willing to vote 9 (pull votes)', reasons.includes('願意投 9'))
  check('reason: 9 has no identity and is pushing me', reasons.includes('9 沒身份'))
  check('forbidden: do not hard-push 7 as fake hunter', forbidden.includes('7') && forbidden.includes('假獵人'))
  check('script direction: release 7, push 9', script.includes('改投 9'))
  check('confidence is high', r.recommendation.confidence >= 0.7, `conf=${r.recommendation.confidence}`)
}

// ---------------------------------------------------------------------------
// TOWN SCENARIO — seer查殺 drives the vote
// ---------------------------------------------------------------------------
function townSeerScenario() {
  section('TOWN: I am the seer, I checked 4 = wolf')
  const state = createGameState({
    board: '9-standard',
    myNumber: 1,
    myRole: 'seer',
    wolfPartners: [],
    rules: DEFAULT_RULES,
    now: 1,
    id: 'town',
  })
  state.day = 1
  state.phase = 'vote'
  state.events = [
    ev({ day: 1, phase: 'day', actor: 1, type: 'claim_role', roleClaim: 'seer' }),
    ev({ day: 1, phase: 'day', actor: 1, target: 4, type: 'seer_check_bad' }),
    ev({ day: 1, phase: 'day', actor: 4, target: 1, type: 'accuse' }),
  ]
  const r = analyze(state)
  console.log('  headline:', r.recommendation.headline, '| reasons:', r.reasonChain.join(' | '))
  check('recommends VOTE', r.recommendation.action === 'vote')
  check('target is 4 (查殺)', r.recommendation.target === 4, `got ${r.recommendation.target}`)
  check('reason mentions 查殺', r.reasonChain.join(' ').includes('查殺'))
}

// ---------------------------------------------------------------------------
// COUNTERCLAIM — two seers, one is a wolf
// ---------------------------------------------------------------------------
function counterclaimScenario() {
  section('COUNTERCLAIM: 3 and 5 both claim seer')
  const state = createGameState({
    board: '9-standard',
    myNumber: 1,
    myRole: 'villager',
    wolfPartners: [],
    rules: DEFAULT_RULES,
    now: 1,
    id: 'cc',
  })
  state.day = 1
  state.phase = 'day'
  state.events = [
    ev({ day: 1, phase: 'day', actor: 3, type: 'claim_role', roleClaim: 'seer' }),
    ev({ day: 1, phase: 'day', actor: 5, type: 'claim_role', roleClaim: 'seer' }),
    ev({ day: 1, phase: 'day', actor: 3, target: 5, type: 'seer_check_bad' }),
  ]
  const r = analyze(state)
  console.log('  notes:', r.advanced.notes.join(' | '))
  check('advanced notes flag the seer counterclaim', r.advanced.notes.some((n) => n.includes('對跳')))
}

// ---------------------------------------------------------------------------
// OPENING — no events yet
// ---------------------------------------------------------------------------
function openingScenario() {
  section('OPENING: fresh game, villager, no events')
  const state = createGameState({
    board: '9-standard',
    myNumber: 2,
    myRole: 'villager',
    wolfPartners: [],
    rules: DEFAULT_RULES,
    now: 1,
    id: 'open',
  })
  const r = analyze(state)
  check(
    'opening does not force a vote (wait/speak)',
    r.recommendation.action === 'speak' || r.recommendation.action === 'wait',
    `action=${r.recommendation.action}`,
  )
  check('opening has no vote target', r.recommendation.target === undefined)
  check('opening gives non-empty guidance', r.reasonChain.length > 0)
}

// ---------------------------------------------------------------------------
// EARLY SINGLE CLAIM — do not invent a push target from too little information
// ---------------------------------------------------------------------------
function earlySingleSeerClaimWolfScenario() {
  section('EARLY: I am wolf, only 1 claims seer; do not force a vote')
  const state = createGameState({
    board: '9-standard',
    myNumber: 8,
    myRole: 'werewolf',
    wolfPartners: [2, 4],
    rules: DEFAULT_RULES,
    now: 1,
    id: 'early-single-seer',
  })
  state.day = 1
  state.phase = 'day'
  state.events = [ev({ day: 1, phase: 'day', actor: 1, type: 'claim_role', roleClaim: 'seer' })]

  const r = analyze(state)
  const text = [r.recommendation.headline, ...r.reasonChain, ...r.forbiddenLines, r.speechStrategy.shortScript].join(' | ')

  console.log('  headline:', r.recommendation.headline, '| script:', r.speechStrategy.shortScript)
  check('does not recommend VOTE', r.recommendation.action !== 'vote', `action=${r.recommendation.action}`)
  check('does not pick random target 3', r.recommendation.target !== 3, `target=${r.recommendation.target}`)
  check('headline tells user to keep listening', r.recommendation.headline.includes('先聽完'))
  check('does not invent that 3 attacked me', !text.includes('3 一直踩我'))
  check('does not say 3 is best to push', !text.includes('3 沒跳身份，最好帶'))
  check('mentions the real observed fact: 1 claimed seer', text.includes('1 跳預'))
}

// ---------------------------------------------------------------------------
// FAKE SEER — a player claims witch yet reports a seer-check (must NOT be trusted)
// ---------------------------------------------------------------------------
function fakeSeerScenario() {
  section('FAKE SEER: 4 claims witch but reports a check on 6 (must not be trusted)')
  const state = createGameState({
    board: '9-standard',
    myNumber: 1,
    myRole: 'villager',
    wolfPartners: [],
    rules: DEFAULT_RULES,
    now: 1,
    id: 'fake',
  })
  state.day = 1
  state.phase = 'vote'
  state.events = [
    ev({ day: 1, phase: 'day', actor: 4, type: 'claim_role', roleClaim: 'witch' }),
    ev({ day: 1, phase: 'day', actor: 4, target: 6, type: 'seer_check_bad' }),
  ]
  const r = analyze(state)
  console.log('  headline:', r.recommendation.headline, '| reasons:', r.reasonChain.join(' | '))
  check('does NOT treat the fake check as a real 查殺', !r.reasonChain.join(' ').includes('預言家查殺 6'))
  check(
    'does NOT vote 6 at high confidence off a fabricated check',
    !(r.recommendation.target === 6 && r.recommendation.confidence >= 0.9),
    `target=${r.recommendation.target} conf=${r.recommendation.confidence}`,
  )
}

// ---------------------------------------------------------------------------
// DEAD ACCUSER — pressure from a dead player must not drive the live vote
// ---------------------------------------------------------------------------
function deadAccuserScenario() {
  section('DEAD ACCUSER: dead player 2 accused 5; live seer查殺 9')
  const state = createGameState({
    board: '9-standard',
    myNumber: 1,
    myRole: 'villager',
    wolfPartners: [],
    rules: DEFAULT_RULES,
    now: 1,
    id: 'dead',
  })
  state.day = 2
  state.phase = 'vote'
  state.players.forEach((p) => {
    if (p.id === 2) p.alive = false
  })
  state.events = [
    ev({ day: 1, phase: 'night', actor: 'wolves', target: 2, type: 'wolf_kill' }),
    ev({ day: 2, phase: 'day', actor: 2, target: 5, type: 'want_vote' }), // dead voter
    ev({ day: 2, phase: 'day', actor: 3, type: 'claim_role', roleClaim: 'seer' }),
    ev({ day: 2, phase: 'day', actor: 3, target: 9, type: 'seer_check_bad' }),
  ]
  const r = analyze(state)
  console.log('  headline:', r.recommendation.headline)
  check('ignores the dead player and votes the live查殺 9', r.recommendation.target === 9, `got ${r.recommendation.target}`)
}

function main() {
  console.log('WolfBoard engine tests')
  criticalScenario()
  townSeerScenario()
  counterclaimScenario()
  fakeSeerScenario()
  deadAccuserScenario()
  openingScenario()
  earlySingleSeerClaimWolfScenario()
  console.log(`\n${passed} passed, ${failed} failed`)
  if (failed > 0) process.exit(1)
}

main()
