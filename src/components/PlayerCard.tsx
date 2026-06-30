import { useRef } from 'react'
import type { Player } from '../types'
import { ROLE_LABEL } from '../data/labels'
import { cn } from '../utils/cn'
import { useSelectPulse } from '../animations'

interface PlayerCardProps {
  player: Player
  isSpeaker?: boolean
  isSelected?: boolean
  isRecommended?: boolean
  onTap?: (id: number) => void
  showLean?: boolean
}

const TAG_PRIORITY = [
  '查殺',
  '金水',
  '踩你',
  '對跳',
  '跳預言家',
  '跳女巫',
  '跳獵人',
  '踩好人',
  '抬狼',
  '投好人',
  '被踩',
  '狼隊友',
  '沉默',
  '報民',
]

function tagTone(tag: string): string {
  if (['查殺', '踩好人', '抬狼', '投好人', '狼隊友'].includes(tag)) return 'bg-danger/15 text-danger'
  if (tag === '金水') return 'bg-safe/15 text-safe'
  if (['踩你', '對跳', '被踩'].includes(tag)) return 'bg-primary/15 text-primary'
  if (tag.startsWith('跳')) return 'bg-god/15 text-god'
  return 'bg-card-2 text-muted'
}

function leanWord(wolf: number): { text: string; tone: string } {
  if (wolf >= 62) return { text: '疑狼:高', tone: 'text-danger' }
  if (wolf >= 45) return { text: '疑狼:中', tone: 'text-primary' }
  return { text: '疑狼:低', tone: 'text-muted' }
}

export function PlayerCard({
  player,
  isSpeaker,
  isSelected,
  isRecommended,
  onTap,
  showLean = true,
}: PlayerCardProps) {
  const ref = useRef<HTMLButtonElement>(null)
  useSelectPulse(ref, !!isSelected)

  const dead = !player.alive
  const tags = player.tags
    .filter((t) => t !== '我')
    .sort((a, b) => {
      const ia = TAG_PRIORITY.indexOf(a)
      const ib = TAG_PRIORITY.indexOf(b)
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })
    .slice(0, 2)

  const lean = leanWord(player.scores.wolf)

  return (
    <button
      ref={ref}
      type="button"
      disabled={dead}
      onClick={() => onTap?.(player.id)}
      aria-pressed={isSelected}
      className={cn(
        'relative flex aspect-[4/5] w-full flex-col items-stretch rounded-2xl border p-2 text-left no-select transition-colors',
        'min-h-[84px]',
        dead ? 'border-line bg-card/60 opacity-55' : 'bg-card',
        isSelected ? 'border-primary shadow-glow' : 'border-line',
        isSpeaker && !isSelected ? 'border-primary/70' : '',
      )}
    >
      {/* top row: number + corner marker */}
      <div className="flex items-start justify-between">
        <span
          className={cn(
            'text-2xl font-extrabold leading-none tabular-nums',
            dead ? 'text-muted line-through' : 'text-ink',
          )}
        >
          {player.id}
        </span>
        <span className="flex flex-col items-end gap-0.5">
          {player.isMe && (
            <span className="chip bg-primary text-black px-1.5 py-0">我</span>
          )}
          {isSpeaker && !player.isMe && (
            <span className="chip bg-primary/20 text-primary px-1.5 py-0">說</span>
          )}
          {isRecommended && (
            <span className="chip bg-primary text-black px-1.5 py-0">建議</span>
          )}
        </span>
      </div>

      {/* role / claim line */}
      <div className="mt-1 min-h-[18px] text-xs">
        {player.isMe && player.knownRole ? (
          <span className="font-semibold text-primary">{ROLE_LABEL[player.knownRole]}</span>
        ) : player.claimRole ? (
          <span className="text-god">跳{ROLE_LABEL[player.claimRole]}</span>
        ) : (
          <span className="text-muted">未跳身份</span>
        )}
      </div>

      {/* tags */}
      <div className="mt-auto flex flex-wrap gap-1">
        {tags.map((t) => (
          <span key={t} className={cn('chip px-1.5 py-0 text-[10px]', tagTone(t))}>
            {t}
          </span>
        ))}
      </div>

      {/* lean line — text label, not colour-only */}
      {showLean && !player.isMe && !dead && (
        <div className={cn('mt-1 text-[10px] font-medium', lean.tone)}>{lean.text}</div>
      )}

      {dead && (
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-2xl">
          💀
        </span>
      )}
    </button>
  )
}
