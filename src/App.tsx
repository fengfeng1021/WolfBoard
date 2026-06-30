import { useGameStore } from './store/useGameStore'
import { SetupPage } from './pages/SetupPage'
import { GamePage } from './pages/GamePage'

export default function App() {
  const game = useGameStore((s) => s.game)
  // Performance Mode applies the `.perf-mode` class so CSS transitions/shadows
  // are disabled too (GSAP tweens are gated separately via useMotionEnabled).
  const perf = useGameStore((s) => s.game?.performanceMode ?? false)
  return (
    <div className={perf ? 'perf-mode' : undefined}>{game ? <GamePage /> : <SetupPage />}</div>
  )
}
