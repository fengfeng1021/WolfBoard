import type { Actor, GameEvent } from '../types'
import { EVENT_ICON, EVENT_LABEL, ROLE_LABEL } from '../data/labels'
import { useGameStore } from '../store/useGameStore'
import { Reveal } from '../animations'
import { cn } from '../utils/cn'

function actorLabel(a: Actor | undefined): string {
  if (a === undefined) return '—'
  if (a === 'system') return '系統'
  if (a === 'wolves') return '狼隊'
  if (a === 'witch') return '女巫'
  if (a === 'hunter') return '獵人'
  return String(a)
}

function describe(e: GameEvent): string {
  if (e.type === 'claim_role') return `${actorLabel(e.actor)} 跳${ROLE_LABEL[e.roleClaim ?? 'unknown']}`
  if (e.target != null) return `${actorLabel(e.actor)} ${EVENT_LABEL[e.type]} ${e.target}`
  return `${actorLabel(e.actor)} ${EVENT_LABEL[e.type]}`
}

interface TimelineProps {
  className?: string
  dense?: boolean
}

export function Timeline({ className, dense }: TimelineProps) {
  const events = useGameStore((s) => s.game?.events ?? [])
  const undoLast = useGameStore((s) => s.undoLast)
  const removeEvent = useGameStore((s) => s.removeEvent)
  const ordered = [...events].reverse()

  return (
    <section className={cn('card-surface flex min-h-0 flex-col p-3', className)}>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">時間軸</h3>
        <button
          type="button"
          onClick={undoLast}
          disabled={events.length === 0}
          className="rounded-lg border border-line bg-card-2 px-2.5 py-1 text-xs text-ink no-select active:opacity-80 disabled:opacity-40"
        >
          ↶ 撤銷
        </button>
      </div>

      {ordered.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">還沒有紀錄，開始記錄發言吧</p>
      ) : (
        <ul className={cn('flex-1 space-y-1.5 overflow-y-auto scroll-thin', dense ? 'max-h-none' : 'max-h-[40vh]')}>
          {ordered.map((e) => (
            <Reveal key={e.id}>
              <li className="group flex items-center gap-2 rounded-lg bg-card-2 px-2.5 py-1.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-card text-xs">
                  {EVENT_ICON[e.type]}
                </span>
                <span className="shrink-0 text-[10px] text-muted">D{e.day}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-ink">{describe(e)}</span>
                <button
                  type="button"
                  onClick={() => removeEvent(e.id)}
                  aria-label="刪除這筆"
                  className="shrink-0 rounded px-1 text-xs text-muted no-select hover:text-danger"
                >
                  ✕
                </button>
              </li>
            </Reveal>
          ))}
        </ul>
      )}
    </section>
  )
}
