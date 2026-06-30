import { useState } from 'react'
import type { Actor, EventType } from '../../types'
import { useGameStore } from '../../store/useGameStore'
import { cn } from '../../utils/cn'

interface NightAction {
  type: EventType
  actor: Actor
  label: string
  tone: string
  note?: string
}

const NIGHT_ACTIONS: NightAction[] = [
  { type: 'wolf_kill', actor: 'wolves', label: '狼刀', tone: 'border-danger/50 text-danger' },
  { type: 'witch_save', actor: 'witch', label: '女巫救', tone: 'border-safe/50 text-safe' },
  { type: 'witch_poison', actor: 'witch', label: '女巫毒', tone: 'border-god/50 text-god' },
  { type: 'gun', actor: 'hunter', label: '獵人開槍', tone: 'border-primary/50 text-primary' },
  { type: 'death', actor: 'system', label: '標記死亡', tone: 'border-line text-ink' },
]

export function NightView() {
  const game = useGameStore((s) => s.game)
  const analysis = useGameStore((s) => s.analysis)
  const record = useGameStore((s) => s.record)
  const advanceDay = useGameStore((s) => s.advanceDay)
  const [target, setTarget] = useState<number | null>(null)

  if (!game) return null
  const alive = game.players.filter((p) => p.alive).map((p) => p.id)
  const day = game.day

  const doAction = (a: NightAction) => {
    if (target == null) return
    record({ type: a.type, actor: a.actor, target, phase: 'night', day })
    setTarget(null)
  }

  const hunterPoisonBlocked = game.myRole === 'hunter' && !game.rules.hunterCanShootWhenPoisoned

  return (
    <div className="space-y-3">
      {/* role tip */}
      <div className="card-surface p-3">
        <div className="text-sm font-bold text-ink">{analysis?.recommendation.headline ?? '夜晚行動'}</div>
        <ul className="mt-1 space-y-0.5">
          {(analysis?.reasonChain ?? ['先看刀口，再決定用藥或開槍']).slice(0, 3).map((r, i) => (
            <li key={i} className="text-xs text-muted">
              • {r}
            </li>
          ))}
        </ul>
      </div>

      {/* rule warnings */}
      {game.myRole === 'witch' && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          ⚠ 毒錯好人等於幫狼，沒把握別亂毒
          {!game.rules.witchCanSelfSaveFirstNight && ' · 本局首夜不能自救'}
        </div>
      )}
      {hunterPoisonBlocked && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          ⚠ 本局規則：獵人被毒不能開槍
        </div>
      )}

      {/* target picker */}
      <section className="card-surface p-3">
        <h3 className="mb-2 text-sm font-semibold text-ink">選目標</h3>
        <div className="flex flex-wrap gap-1.5">
          {alive.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTarget(target === id ? null : id)}
              className={cn(
                'h-10 min-w-[40px] rounded-lg border px-2 text-sm font-bold tabular-nums no-select active:opacity-80',
                target === id ? 'border-primary bg-primary text-black' : 'border-line bg-card-2 text-ink',
              )}
            >
              {id}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {NIGHT_ACTIONS.map((a) => (
            <button
              key={a.type}
              type="button"
              disabled={target == null}
              onClick={() => doAction(a)}
              className={cn(
                'rounded-xl border bg-card-2 px-3 py-2.5 text-sm font-semibold no-select active:opacity-80',
                a.tone,
                target == null && 'opacity-40',
              )}
            >
              {a.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          {target == null ? '先點上面的目標，再點動作' : `已選目標 ${target}`}
        </p>
      </section>

      {/* settle */}
      <section className="card-surface p-3">
        <button type="button" onClick={() => advanceDay()} className="btn-primary w-full py-3">
          結束夜晚 → 天亮
        </button>
        <p className="mt-2 text-center text-xs text-muted">
          死亡請先用上面動作標記；平安夜直接按此進入白天
        </p>
      </section>
    </div>
  )
}
