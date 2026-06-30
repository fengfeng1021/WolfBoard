import type { CardView } from '../types'
import { PlayerCard } from './PlayerCard'

interface PlayerGridProps {
  cards: CardView[]
  selectedPlayer?: number | null
  speaker?: number
  recommendedTarget?: number
  onTap?: (id: number) => void
}

export function PlayerGrid({ cards, selectedPlayer, speaker, recommendedTarget, onTap }: PlayerGridProps) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {cards.map((c) => (
        <PlayerCard
          key={c.id}
          card={c}
          isSelected={selectedPlayer === c.id}
          isSpeaker={speaker === c.id}
          isRecommended={recommendedTarget === c.id}
          onTap={onTap}
        />
      ))}
    </div>
  )
}
