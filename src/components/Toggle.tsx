import { cn } from '../utils/cn'

interface ToggleProps {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
  className?: string
}

/** Accessible switch with a clear label — never relies on colour alone. */
export function Toggle({ checked, onChange, label, hint, className }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-card-2 px-3 py-2.5 text-left no-select active:opacity-80',
        className,
      )}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-primary' : 'bg-line',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform',
            checked ? 'translate-x-[22px]' : 'translate-x-0.5',
          )}
        />
        <span className="sr-only">{checked ? '開' : '關'}</span>
      </span>
    </button>
  )
}
