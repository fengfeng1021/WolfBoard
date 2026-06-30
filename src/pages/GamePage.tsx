import { useEffect, useState } from 'react'
import type { Phase } from '../types'
import { useGameStore } from '../store/useGameStore'
import { useRecorder } from '../store/useRecorder'
import { PhaseHeader } from '../components/PhaseHeader'
import { SpeakerBar } from '../components/SpeakerBar'
import { PlayerGrid } from '../components/PlayerGrid'
import { ActionPanel } from '../components/ActionPanel'
import { Timeline } from '../components/Timeline'
import { StrategyPanel } from '../components/StrategyPanel'
import { MobileStrategy } from '../components/MobileStrategy'
import { SectionTabs, type GameView } from '../components/SectionTabs'
import { VotingView } from '../components/views/VotingView'
import { NightView } from '../components/views/NightView'
import { ReviewView } from '../components/views/ReviewView'

function phaseToView(phase: Phase | undefined): GameView {
  if (phase === 'vote') return 'vote'
  if (phase === 'night') return 'night'
  if (phase === 'ended') return 'review'
  return 'day'
}

export function GamePage() {
  const game = useGameStore((s) => s.game)
  const scored = useGameStore((s) => s.scored)
  const analysis = useGameStore((s) => s.analysis)
  const setSpeaker = useGameStore((s) => s.setSpeaker)
  const goToPhase = useGameStore((s) => s.goToPhase)
  const { tapPlayer, selectedPlayer, speaker } = useRecorder()

  const [view, setView] = useState<GameView>(() => phaseToView(game?.phase))

  // Keep the visible tab in sync with external phase changes (e.g. advanceDay
  // from the night view, or restoring a saved game). Never clobber the Review tab.
  const phase = game?.phase
  useEffect(() => {
    setView((prev) => (prev === 'review' ? prev : phaseToView(phase)))
  }, [phase])

  if (!game) return null
  const recTarget = analysis?.recommendation.target
  const cards = analysis?.cards ?? []

  const changeView = (v: GameView) => {
    setView(v)
    if (v === 'day') goToPhase('day')
    else if (v === 'vote') goToPhase('vote')
    else if (v === 'night') goToPhase('night')
    // review keeps the current phase
  }

  const dayBoard = (
    <>
      <SpeakerBar players={scored} speaker={speaker} onSelect={setSpeaker} />
      <PlayerGrid
        cards={cards}
        selectedPlayer={selectedPlayer}
        speaker={speaker}
        recommendedTarget={recTarget}
        onTap={tapPlayer}
      />
      <ActionPanel />
    </>
  )

  const centerView = (() => {
    switch (view) {
      case 'vote':
        return <VotingView />
      case 'night':
        return <NightView />
      case 'review':
        return <ReviewView />
      default:
        return <div className="space-y-3">{dayBoard}</div>
    }
  })()

  return (
    <div className="h-[100dvh] bg-bg text-ink">
      {/* ---------------- Mobile (default) ---------------- */}
      <div className="flex h-full flex-col md:hidden">
        <PhaseHeader />
        <MobileStrategy />
        <main className="flex-1 space-y-3 overflow-y-auto scroll-thin p-3">
          {centerView}
          {view === 'day' && <Timeline dense />}
        </main>
        <nav className="border-t border-line bg-bg/95 px-3 py-2 pb-safe backdrop-blur">
          <SectionTabs value={view} onChange={changeView} />
        </nav>
      </div>

      {/* ---------------- iPad / Desktop (md+) ---------------- */}
      <div className="hidden h-full flex-col md:flex">
        <PhaseHeader />
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(280px,0.95fr)_minmax(360px,1.3fr)_minmax(320px,1fr)] gap-3 p-3 xl:gap-4 xl:p-4">
          {/* left */}
          <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto scroll-thin">
            <div className="card-surface p-3">
              <SpeakerBar players={scored} speaker={speaker} onSelect={setSpeaker} />
              <div className="mt-3">
                <PlayerGrid
                  cards={cards}
                  selectedPlayer={selectedPlayer}
                  speaker={speaker}
                  recommendedTarget={recTarget}
                  onTap={tapPlayer}
                />
              </div>
            </div>
            <Timeline className="flex-1" dense />
          </aside>

          {/* center */}
          <section className="flex min-h-0 flex-col gap-3 overflow-y-auto scroll-thin">
            <SectionTabs value={view} onChange={changeView} />
            {view === 'day' ? <ActionPanel /> : centerView}
          </section>

          {/* right */}
          <aside className="min-h-0 overflow-y-auto scroll-thin">
            <StrategyPanel />
          </aside>
        </div>
      </div>
    </div>
  )
}
