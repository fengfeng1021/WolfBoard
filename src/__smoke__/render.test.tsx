/* eslint-disable no-console */
// Client-side render smoke test using jsdom + React createRoot.
// This exercises the real browser code path (live store + GSAP effects),
// unlike SSR which only sees the initial store snapshot.
// Run with: npm run test:render

import { JSDOM } from 'jsdom'

let failed = 0
function check(name: string, cond: boolean, detail = '') {
  if (cond) console.log(`  ✓ ${name}`)
  else {
    failed += 1
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

async function main() {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    pretendToBeVisual: true,
    url: 'http://localhost/',
  })
  const w = dom.window as unknown as Window & typeof globalThis
  const g = globalThis as unknown as Record<string, unknown>
  g.window = w
  g.document = w.document
  g.HTMLElement = w.HTMLElement
  g.Node = w.Node
  g.getComputedStyle = w.getComputedStyle.bind(w)
  g.requestAnimationFrame = w.requestAnimationFrame.bind(w)
  g.cancelAnimationFrame = w.cancelAnimationFrame.bind(w)
  g.localStorage = w.localStorage
  g.IS_REACT_ACT_ENVIRONMENT = true

  const React = (await import('react')).default
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react-dom/test-utils')
  const App = (await import('../App')).default
  const { useGameStore } = await import('../store/useGameStore')
  const { DEFAULT_RULES } = await import('../engine/factory')

  const html = () => w.document.getElementById('root')?.innerHTML ?? ''
  const root = createRoot(w.document.getElementById('root')!)
  const flush = (fn: () => void) => act(() => fn())

  console.log('WolfBoard client render smoke test\n')

  // 1. Setup page
  flush(() => root.render(React.createElement(App)))
  check('setup renders', html().includes('WolfBoard') && html().includes('我的座號'))

  // 2. Start a game (wolf) and drive to the critical final three
  flush(() =>
    useGameStore.getState().newGame({
      board: '9-standard',
      myNumber: 8,
      myRole: 'werewolf',
      wolfPartners: [],
      rules: DEFAULT_RULES,
    }),
  )
  check('game day board renders', html().includes('時間軸') && html().includes('記錄發言'))
  check('speaker bar renders', html().includes('發言者'))

  flush(() => {
    for (let i = 1; i <= 6; i++)
      useGameStore.getState().record({ type: 'death', actor: 'system', target: i, phase: 'night' })
  })
  flush(() => useGameStore.getState().setSpeaker(7))
  flush(() => useGameStore.getState().record({ type: 'claim_role', actor: 7, roleClaim: 'hunter' }))
  flush(() => useGameStore.getState().record({ type: 'want_vote', actor: 7, target: 9 }))
  flush(() => useGameStore.getState().record({ type: 'accuse', actor: 9, target: 8 }))
  flush(() => useGameStore.getState().goToPhase('vote'))

  check('critical recommendation visible (建議投 9)', html().includes('建議投 9'), html().slice(0, 0))

  // glance cards render grounded info (player 7 claim, player 9 stance/pressure)
  check('card shows 7 hunter claim (跳獵)', html().includes('跳獵'))
  check('card shows stance to me (踩我)', html().includes('踩我'))
  check('card shows pressure count (被踩)', html().includes('被踩'))

  // 3. Voting view
  check('voting view renders', html().includes('票數') && html().includes('誰在投'))

  // 4. Night view
  flush(() => useGameStore.getState().goToPhase('night'))
  check('night view renders', html().includes('選目標'))

  // 5. Back to day view
  flush(() => useGameStore.getState().goToPhase('day'))
  check('back to day renders action panel', html().includes('記錄發言'))

  // 6. timeline reflects recorded events (desktop left column always shows it)
  check('timeline lists the accuse event (9 指控 8)', html().includes('指控 8'))
  check('timeline lists the want-vote event (7 想投 9)', html().includes('想投 9'))

  flush(() => root.unmount())

  console.log(failed === 0 ? '\nclient render OK' : `\n${failed} render failures`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((e) => {
  console.error('FATAL', e)
  process.exit(1)
})
