import type { Role } from '../types'
import { ROLE_LABEL } from '../data/labels'
import { cn } from '../utils/cn'

const TONE: Record<Role, string> = {
  werewolf: 'bg-danger/15 text-danger border-danger/40',
  seer: 'bg-god/15 text-god border-god/40',
  witch: 'bg-god/15 text-god border-god/40',
  hunter: 'bg-god/15 text-god border-god/40',
  villager: 'bg-card-2 text-ink border-line',
  unknown: 'bg-card-2 text-muted border-line',
}

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <span className={cn('chip border', TONE[role], className)}>{ROLE_LABEL[role]}</span>
  )
}
