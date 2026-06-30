import { useState } from 'react'
import { ROLE_LABEL, PHASE_LABEL } from '../data/labels'
import { useGameStore } from '../store/useGameStore'
import { Toggle } from './Toggle'
import { cn } from '../utils/cn'

export function PhaseHeader() {
  const game = useGameStore((s) => s.game)
  const setPerformanceMode = useGameStore((s) => s.setPerformanceMode)
  const resetGame = useGameStore((s) => s.resetGame)
  const advanceDay = useGameStore((s) => s.advanceDay)
  const [menuOpen, setMenuOpen] = useState(false)

  if (!game) return null
  const aliveCount = game.players.filter((p) => p.alive).length

  return (
    <header className="relative z-20 flex items-center gap-2 border-b border-line bg-bg/95 px-3 py-2 backdrop-blur pt-safe">
      <div className="flex items-center gap-1.5">
        <span className="chip bg-primary/15 text-primary">D{game.day}</span>
        <span className="chip bg-card-2 text-ink">{PHASE_LABEL[game.phase]}</span>
      </div>

      <div className="ml-1 min-w-0 flex-1 truncate text-xs text-muted">
        我 <b className="text-ink">{game.myNumber}</b>
        <span className="mx-1">·</span>
        <b className="text-primary">{ROLE_LABEL[game.myRole]}</b>
      </div>

      <span className="chip bg-card-2 text-muted">
        存活 <b className="text-ink">{aliveCount}</b>/{game.playerCount}
      </span>

      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="選單"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-card-2 text-lg no-select active:opacity-80"
      >
        ⚙
      </button>

      {menuOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-2 top-12 z-20 w-60 space-y-2 rounded-xl border border-line bg-card p-3 shadow-card">
            <Toggle
              checked={game.performanceMode}
              onChange={setPerformanceMode}
              label="省電模式"
              hint="關閉大部分動畫"
            />
            <button
              type="button"
              onClick={() => {
                advanceDay()
                setMenuOpen(false)
              }}
              className={cn('btn-ghost w-full')}
            >
              進入下一天
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('開新的一局？目前這局會被清除。')) {
                  resetGame()
                }
                setMenuOpen(false)
              }}
              className="btn-danger w-full"
            >
              開新局（清除本局）
            </button>
          </div>
        </>
      )}
    </header>
  )
}
