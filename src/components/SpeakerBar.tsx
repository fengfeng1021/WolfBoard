import type { Player } from '../types'
import { cn } from '../utils/cn'

interface SpeakerBarProps {
  players: Player[]
  speaker?: number
  onSelect: (id: number) => void
}

/** Horizontal selector for "who is speaking now". Dead seats are disabled. */
export function SpeakerBar({ players, speaker, onSelect }: SpeakerBarProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-xs font-medium text-muted">發言者</span>
      <div className="flex flex-1 items-center gap-1.5 overflow-x-auto scroll-thin pb-1">
        {players.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={!p.alive}
            onClick={() => onSelect(p.id)}
            className={cn(
              'h-10 w-10 shrink-0 rounded-lg border text-sm font-bold tabular-nums no-select transition-colors',
              !p.alive && 'opacity-40 line-through',
              speaker === p.id
                ? 'border-primary bg-primary text-black'
                : 'border-line bg-card-2 text-ink active:opacity-80',
            )}
          >
            {p.id}
          </button>
        ))}
      </div>
    </div>
  )
}
