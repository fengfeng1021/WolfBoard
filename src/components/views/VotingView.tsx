import { useMemo, useState } from 'react'
import { useGameStore } from '../../store/useGameStore'
import { cn } from '../../utils/cn'

export function VotingView() {
  const game = useGameStore((s) => s.game)
  const analysis = useGameStore((s) => s.analysis)
  const record = useGameStore((s) => s.record)
  const castVote = useGameStore((s) => s.castVote)
  const goToPhase = useGameStore((s) => s.goToPhase)
  const [voter, setVoter] = useState<number | null>(null)

  const alive = useMemo(() => (game ? game.players.filter((p) => p.alive).map((p) => p.id) : []), [game])

  if (!game) return null
  const day = game.day

  const voteEvents = game.events.filter(
    (e) => e.day === day && (e.type === 'vote' || e.type === 'abstain'),
  )
  const latestByVoter = new Map<number, number | 'abstain'>()
  for (const e of voteEvents) {
    if (typeof e.actor === 'number') {
      latestByVoter.set(e.actor, e.type === 'abstain' ? 'abstain' : (e.target ?? 0))
    }
  }

  const tally = new Map<number, number>()
  latestByVoter.forEach((t) => {
    if (typeof t === 'number') tally.set(t, (tally.get(t) ?? 0) + 1)
  })
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1])
  const leader = ranked.length > 0 && (ranked.length === 1 || ranked[0][1] > ranked[1][1]) ? ranked[0][0] : null
  const recTarget = analysis?.recommendation.action === 'vote' ? analysis.recommendation.target : undefined

  // Next unvoted seat after `from`. Include `from` in the voted set because the
  // store update from castVote hasn't re-rendered latestByVoter yet (avoids a
  // stale-snapshot re-select of the seat that just voted).
  const nextVoter = (from: number) => {
    const voted = new Set(latestByVoter.keys())
    voted.add(from)
    const idx = alive.indexOf(from)
    for (let i = 1; i <= alive.length; i++) {
      const cand = alive[(idx + i) % alive.length]
      if (!voted.has(cand)) return cand
    }
    return null
  }

  const cast = (target: number | 'abstain') => {
    if (voter == null) return
    castVote(voter, target) // atomic replace in a single commit
    setVoter(nextVoter(voter))
  }

  const settleExile = (target: number) => {
    record({ type: 'exile', actor: 'system', target, phase: 'vote', day })
    goToPhase('night') // exile resolved -> move the round to night
  }

  return (
    <div className="space-y-3">
      {/* recommendation — desktop only; on mobile the sticky MobileStrategy bar shows it */}
      <div className="card-surface hidden items-center gap-3 p-3 md:flex">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-2xl font-extrabold text-primary tabular-nums">
          {recTarget ?? '—'}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-ink">{analysis?.recommendation.headline ?? '收集投票'}</div>
          <div className="truncate text-xs text-muted">{analysis?.reasonChain[0] ?? '先選投票者，再點目標'}</div>
        </div>
      </div>

      {/* voter picker */}
      <section className="card-surface p-3">
        <h3 className="mb-2 text-sm font-semibold text-ink">誰在投？</h3>
        <div className="flex flex-wrap gap-1.5">
          {alive.map((id) => {
            const v = latestByVoter.get(id)
            return (
              <button
                key={id}
                type="button"
                onClick={() => setVoter(id)}
                className={cn(
                  'relative h-10 min-w-[40px] rounded-lg border px-2 text-sm font-bold tabular-nums no-select',
                  voter === id ? 'border-primary bg-primary text-black' : 'border-line bg-card-2 text-ink',
                )}
              >
                {id}
                {v !== undefined && (
                  <span className="absolute -bottom-1 -right-1 rounded bg-card px-1 text-[9px] text-muted">
                    {v === 'abstain' ? '棄' : `→${v}`}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* target picker */}
        <div className="mt-3">
          <div className="mb-1 text-xs text-muted">
            {voter == null ? '先點上面的投票者' : `玩家 ${voter} 投給：`}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {alive
              .filter((id) => id !== voter)
              .map((id) => (
                <button
                  key={id}
                  type="button"
                  disabled={voter == null}
                  onClick={() => cast(id)}
                  className={cn(
                    'relative h-12 min-w-[44px] rounded-lg border px-2 text-base font-bold tabular-nums no-select active:opacity-80',
                    recTarget === id
                      ? 'border-primary bg-primary/20 text-primary ring-1 ring-primary'
                      : 'border-line bg-card-2 text-ink',
                    voter == null && 'opacity-40',
                  )}
                >
                  {id}
                  {recTarget === id && (
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded bg-primary px-1 text-[9px] font-semibold text-black">
                      建議
                    </span>
                  )}
                </button>
              ))}
            <button
              type="button"
              disabled={voter == null}
              onClick={() => cast('abstain')}
              className={cn(
                'h-12 rounded-lg border border-line bg-card-2 px-4 text-base text-muted no-select active:opacity-80',
                voter == null && 'opacity-40',
              )}
            >
              棄票
            </button>
          </div>
        </div>
      </section>

      {/* tally */}
      <section className="card-surface p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">票數</h3>
          <span className="text-xs text-muted">已投 {latestByVoter.size}/{alive.length}</span>
        </div>
        {ranked.length === 0 ? (
          <p className="py-2 text-center text-xs text-muted">還沒有票</p>
        ) : (
          <ul className="space-y-1.5">
            {ranked.map(([id, n]) => (
              <li key={id} className="flex items-center gap-2">
                <span className="w-6 text-sm font-bold tabular-nums text-ink">{id}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-line">
                  <div
                    className={cn('h-full rounded-full', leader === id ? 'bg-danger' : 'bg-primary')}
                    style={{ width: `${(n / alive.length) * 100}%` }}
                  />
                </div>
                <span className="w-6 text-right text-sm tabular-nums text-muted">{n}</span>
              </li>
            ))}
          </ul>
        )}
        {leader != null && (
          <button type="button" onClick={() => settleExile(leader)} className="btn-danger mt-3 w-full">
            結算出局：{leader}
          </button>
        )}
        {leader == null && ranked.length > 0 && (
          <p className="mt-2 text-center text-xs text-primary">目前平票，需要 PK 或加票</p>
        )}
      </section>
    </div>
  )
}
