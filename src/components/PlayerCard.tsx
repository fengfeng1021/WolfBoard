import { useRef } from 'react'
import type { CardTag, CardView } from '../types'
import { ROLE_LABEL, ROLE_SHORT } from '../data/labels'
import { cn } from '../utils/cn'
import { useSelectPulse } from '../animations'

interface PlayerCardProps {
  card: CardView
  isSpeaker?: boolean
  isSelected?: boolean
  isRecommended?: boolean
  onTap?: (id: number) => void
}

function tagTone(tag: CardTag): string {
  switch (tag) {
    case 'checkedWolf':
    case 'highRisk':
      return 'bg-danger/15 text-danger'
    case 'ally':
      return 'bg-danger/20 text-danger'
    case 'checkedGood':
      return 'bg-safe/15 text-safe'
    case 'confirmedGod':
    case 'hardToPush':
      return 'bg-god/15 text-god'
    case 'counterclaim':
    case 'attacksMe':
      return 'bg-primary/15 text-primary'
    default:
      return 'bg-card-2 text-muted'
  }
}

export function PlayerCard({ card, isSpeaker, isSelected, isRecommended, onTap }: PlayerCardProps) {
  const ref = useRef<HTMLButtonElement>(null)
  useSelectPulse(ref, !!isSelected)
  const dead = !card.alive

  const claimLine = card.isMe
    ? card.knownRole
      ? ROLE_LABEL[card.knownRole]
      : '我'
    : card.claimRole
      ? `跳${ROLE_SHORT[card.claimRole]}`
      : '無身份'

  const voteLine =
    card.voteTarget != null ? `${card.voteKind === 'vote' ? '投' : '想投'} ${card.voteTarget}` : null

  return (
    <button
      ref={ref}
      type="button"
      disabled={dead}
      onClick={() => onTap?.(card.id)}
      aria-pressed={isSelected}
      className={cn(
        'relative flex aspect-[4/5] w-full flex-col items-stretch rounded-2xl border p-2 text-left no-select transition-colors min-h-[92px]',
        dead ? 'border-line bg-card/60 opacity-55' : 'bg-card',
        isSelected ? 'border-primary shadow-glow' : isSpeaker ? 'border-primary/70' : 'border-line',
      )}
    >
      {/* number + key tag */}
      <div className="flex items-start justify-between gap-1">
        <span
          className={cn(
            'text-2xl font-extrabold leading-none tabular-nums',
            dead ? 'text-muted line-through' : 'text-ink',
          )}
        >
          {card.id}
        </span>
        <span className="flex flex-col items-end gap-0.5">
          {card.isMe && <span className="chip bg-primary text-black px-1.5 py-0">我</span>}
          {isRecommended && <span className="chip bg-primary text-black px-1.5 py-0">建議</span>}
          {!card.isMe && card.tagLabel && (
            <span className={cn('chip px-1.5 py-0 text-[10px]', tagTone(card.tag))}>{card.tagLabel}</span>
          )}
        </span>
      </div>

      {/* claim */}
      <div className="mt-1 text-xs">
        <span
          className={cn(
            'font-semibold',
            card.isMe ? 'text-primary' : card.claimRole ? 'text-god' : 'text-muted',
          )}
        >
          {claimLine}
        </span>
      </div>

      {/* stance + vote */}
      <div className="mt-auto flex flex-wrap items-center gap-1">
        {card.stanceToMe === 'attack' && (
          <span className="chip bg-danger/15 text-danger px-1.5 py-0 text-[10px]">踩我</span>
        )}
        {card.stanceToMe === 'protect' && (
          <span className="chip bg-safe/15 text-safe px-1.5 py-0 text-[10px]">保我</span>
        )}
        {voteLine ? (
          <span className="text-[11px] font-medium text-primary">{voteLine}</span>
        ) : (
          card.stanceToMe === 'none' && !card.isMe && <span className="text-[11px] text-muted">無明確站邊</span>
        )}
      </div>

      {/* pressure / protection counts */}
      {!card.isMe && (
        <div className="mt-0.5 text-[10px] text-muted">
          被踩 {card.pressuredBy} · 被保 {card.protectedByCount}
        </div>
      )}

      {dead && (
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-2xl">💀</span>
      )}
    </button>
  )
}
