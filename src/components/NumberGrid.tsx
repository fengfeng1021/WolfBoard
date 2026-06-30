import { cn } from '../utils/cn'

interface NumberGridProps {
  count: number
  selected: number[]
  onToggle: (n: number) => void
  disabled?: number[]
  className?: string
}

export function NumberGrid({ count, selected, onToggle, disabled = [], className }: NumberGridProps) {
  return (
    <div className={cn('grid grid-cols-5 gap-2 sm:grid-cols-9', className)}>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
        const isSel = selected.includes(n)
        const isDis = disabled.includes(n)
        return (
          <button
            key={n}
            type="button"
            disabled={isDis}
            onClick={() => onToggle(n)}
            className={cn(
              'aspect-square rounded-xl border text-lg font-bold tabular-nums no-select transition-colors',
              isDis && 'opacity-30',
              isSel
                ? 'border-primary bg-primary text-black'
                : 'border-line bg-card-2 text-ink active:opacity-80',
            )}
          >
            {n}
          </button>
        )
      })}
    </div>
  )
}
