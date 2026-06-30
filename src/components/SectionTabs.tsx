import { cn } from '../utils/cn'

export type GameView = 'day' | 'vote' | 'night' | 'review'

const TABS: { id: GameView; label: string; icon: string }[] = [
  { id: 'day', label: '記錄', icon: '📝' },
  { id: 'vote', label: '投票', icon: '🗳' },
  { id: 'night', label: '夜晚', icon: '🌙' },
  { id: 'review', label: '覆盤', icon: '🔍' },
]

interface SectionTabsProps {
  value: GameView
  onChange: (v: GameView) => void
  className?: string
}

export function SectionTabs({ value, onChange, className }: SectionTabsProps) {
  return (
    <nav
      className={cn(
        'grid grid-cols-4 gap-1 rounded-2xl border border-line bg-card p-1',
        className,
      )}
    >
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          aria-current={value === t.id}
          className={cn(
            'flex flex-col items-center gap-0.5 rounded-xl py-2 text-xs font-medium no-select transition-colors',
            value === t.id ? 'bg-primary text-black' : 'text-muted active:opacity-80',
          )}
        >
          <span className="text-base leading-none">{t.icon}</span>
          {t.label}
        </button>
      ))}
    </nav>
  )
}
