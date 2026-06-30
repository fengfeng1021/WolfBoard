import { useState } from 'react'
import { useGameStore } from '../store/useGameStore'
import { StrategyPanel } from './StrategyPanel'
import { Reveal } from '../animations'

function confWord(c: number) {
  if (c >= 0.7) return { text: '高', tone: 'text-safe' }
  if (c >= 0.5) return { text: '中', tone: 'text-primary' }
  return { text: '低', tone: 'text-muted' }
}

/** Always-visible critical recommendation bar + expandable full sheet (mobile). */
export function MobileStrategy() {
  const analysis = useGameStore((s) => s.analysis)
  const [open, setOpen] = useState(false)
  const rec = analysis?.recommendation
  const conf = confWord(rec?.confidence ?? 0)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-3 border-b border-line bg-card px-3 py-2 text-left no-select active:opacity-90"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-xl font-extrabold text-primary tabular-nums">
          {rec?.target ?? '•'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-bold text-ink">{rec?.headline ?? '尚無建議'}</span>
          <span className="block truncate text-xs text-muted">
            {analysis?.reasonChain[0] ?? '記錄發言後會更新建議'}
          </span>
        </span>
        <span className="shrink-0 text-xs text-muted">
          信心 <b className={conf.tone}>{conf.text}</b> ▸
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-40 flex items-end" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <Reveal className="relative max-h-[86vh] w-full overflow-y-auto scroll-thin rounded-t-2xl border-t border-line bg-bg p-3 pb-safe" fromY={40}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink">策略建議</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-line bg-card-2 px-3 py-1 text-sm no-select"
              >
                收起
              </button>
            </div>
            <StrategyPanel />
          </Reveal>
        </div>
      )}
    </>
  )
}
