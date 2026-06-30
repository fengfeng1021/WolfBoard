/* eslint-disable no-console */
// Integration test: drive the Zustand store the same way the UI does.
// Run with: npm run test:store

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

async function main() {
  // Minimal in-memory localStorage so the persist middleware works under Node.
  const mem: Record<string, string> = {}
  ;(globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => mem[k] ?? null,
    setItem: (k: string, v: string) => {
      mem[k] = v
    },
    removeItem: (k: string) => {
      delete mem[k]
    },
    clear: () => {
      for (const k of Object.keys(mem)) delete mem[k]
    },
    key: () => null,
    length: 0,
  } as Storage

  const { useGameStore } = await import('./useGameStore')
  const { DEFAULT_RULES } = await import('../engine/factory')
  const S = () => useGameStore.getState()

  console.log('WolfBoard store integration tests\n')

  // 1. new game
  S().newGame({
    board: '9-standard',
    myNumber: 8,
    myRole: 'werewolf',
    wolfPartners: [],
    rules: DEFAULT_RULES,
  })
  check('new game created', S().game !== null)
  check('starts on day 1', S().game?.day === 1)
  check('9 players, all alive', S().game?.players.filter((p) => p.alive).length === 9)
  check('persisted to storage', !!mem['wolfboard:game'])

  // 2. drive to final three (kill 1..6)
  for (let i = 1; i <= 6; i++) {
    S().record({ type: 'death', actor: 'system', target: i, phase: 'night' })
  }
  check('final three alive (7,8,9)', S().game?.players.filter((p) => p.alive).length === 3)

  // 3. final-three speeches
  S().setSpeaker(7)
  S().record({ type: 'claim_role', actor: 7, roleClaim: 'hunter' })
  S().record({ type: 'want_vote', actor: 7, target: 9 })
  S().record({ type: 'accuse', actor: 9, target: 8 })
  S().goToPhase('vote')

  const rec = S().analysis?.recommendation
  console.log('  -> headline:', rec?.headline)
  check('recommends vote 9', rec?.action === 'vote' && rec?.target === 9, `got ${rec?.target}`)
  check(
    'reason mentions hunter / no counterclaim',
    (S().analysis?.reasonChain.join(' ') ?? '').includes('沒人對跳'),
  )
  check('player 7 claimRole reflected', S().game?.players.find((p) => p.id === 7)?.claimRole === 'hunter')

  // 4. undo last
  const before = S().game?.events.length ?? 0
  S().undoLast()
  check('undo removed one event', (S().game?.events.length ?? 0) === before - 1)

  // 5. removeEvent revives via replay
  const deathEvt = S().game?.events.find((e) => e.type === 'death' && e.target === 3)
  if (deathEvt) S().removeEvent(deathEvt.id)
  check('removing a death revives that player', S().game?.players.find((p) => p.id === 3)?.alive === true)

  // 6. speaker is cleared when that speaker dies
  S().setSpeaker(9)
  check('speaker set to 9', S().game?.currentSpeaker === 9)
  S().record({ type: 'death', actor: 'system', target: 9, phase: 'night' })
  check('speaker cleared after 9 dies', S().game?.currentSpeaker === undefined)

  // 7. atomic castVote replaces, never duplicates a voter
  S().castVote(7, 8)
  S().castVote(7, 5) // change vote
  const votes7 = S().game?.events.filter((e) => e.type === 'vote' && e.actor === 7) ?? []
  check('castVote keeps one vote per voter', votes7.length === 1 && votes7[0].target === 5)

  // 8. reset
  S().resetGame()
  check('reset clears the game', S().game === null)

  console.log(`\n${passed} passed, ${failed} failed`)
  if (failed > 0) process.exit(1)
}

main()
