import type { Player } from '../types'
import { PlayerCard } from './PlayerCard'

interface PlayerGridProps {
  players: Player[]
  selectedPlayer?: number | null
  speaker?: number
  recommendedTarget?: number
  onTap?: (id: number) => void
  showLean?: boolean
}

export function PlayerGrid({
  players,
  selectedPlayer,
  speaker,
  recommendedTarget,
  onTap,
  showLean,
}: PlayerGridProps) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {players.map((p) => (
        <PlayerCard
          key={p.id}
          player={p}
          isSelected={selectedPlayer === p.id}
          isSpeaker={speaker === p.id}
          isRecommended={recommendedTarget === p.id}
          onTap={onTap}
          showLean={showLean}
        />
      ))}
    </div>
  )
}
