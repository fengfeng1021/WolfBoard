import type { Role } from '../types'
import { ROLE_LABEL } from '../data/labels'
import { cn } from '../utils/cn'

interface RolePickerProps {
  value?: Role
  roles: Role[]
  onPick: (r: Role) => void
  size?: 'sm' | 'md'
}

export function RolePicker({ value, roles, onPick, size = 'md' }: RolePickerProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {roles.map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => onPick(r)}
          className={cn(
            'rounded-lg border no-select transition-colors',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-2 text-sm',
            value === r
              ? 'border-primary bg-primary text-black font-semibold'
              : 'border-line bg-card-2 text-ink active:opacity-80',
          )}
        >
          {ROLE_LABEL[r]}
        </button>
      ))}
    </div>
  )
}
