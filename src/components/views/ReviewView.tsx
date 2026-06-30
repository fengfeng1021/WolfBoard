import { useGameStore } from '../../store/useGameStore'
import { EVENT_LABEL, ROLE_LABEL } from '../../data/labels'
import { PlayerGrid } from '../PlayerGrid'
import { Timeline } from '../Timeline'

const KEY_TYPES = new Set(['exile', 'wolf_kill', 'witch_poison', 'gun', 'death', 'seer_check_bad'])

export function ReviewView() {
  const game = useGameStore((s) => s.game)
  const scored = useGameStore((s) => s.scored)
  const analysis = useGameStore((s) => s.analysis)
  if (!game) return null

  const keyEvents = game.events.filter((e) => KEY_TYPES.has(e.type))

  return (
    <div className="space-y-3">
      {/* summary */}
      <section className="card-surface p-4">
        <h3 className="mb-2 text-sm font-semibold text-ink">局勢總結</h3>
        <div className="text-lg font-extrabold text-primary">{analysis?.recommendation.headline}</div>
        <ul className="mt-2 space-y-1">
          {(analysis?.reasonChain ?? []).map((r, i) => (
            <li key={i} className="text-sm text-ink">
              • {r}
            </li>
          ))}
        </ul>
        {analysis && analysis.advanced.notes.length > 0 && (
          <div className="mt-3 space-y-0.5 border-t border-line pt-2">
            {analysis.advanced.notes.map((n, i) => (
              <p key={i} className="text-xs text-muted">
                {n}
              </p>
            ))}
          </div>
        )}
      </section>

      {/* key moments */}
      <section className="card-surface p-4">
        <h3 className="mb-2 text-sm font-semibold text-ink">關鍵時刻</h3>
        {keyEvents.length === 0 ? (
          <p className="text-xs text-muted">目前還沒有關鍵事件（死亡、出局、查殺）。</p>
        ) : (
          <ul className="space-y-1.5">
            {keyEvents.map((e) => (
              <li key={e.id} className="flex items-center gap-2 text-sm text-ink">
                <span className="chip bg-card-2 text-muted">D{e.day}</span>
                <span>
                  {e.type === 'claim_role'
                    ? `${e.actor} 跳${ROLE_LABEL[e.roleClaim ?? 'unknown']}`
                    : `${EVENT_LABEL[e.type]}：${e.target ?? '—'}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* player status */}
      <section className="card-surface p-4">
        <h3 className="mb-2 text-sm font-semibold text-ink">玩家狀態</h3>
        <PlayerGrid players={scored} showLean />
      </section>

      {/* full timeline */}
      <Timeline dense />
    </div>
  )
}
