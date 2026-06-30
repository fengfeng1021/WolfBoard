import { useEffect, useRef, useState } from 'react'
import type { AnalysisResult } from '../types'
import { useGameStore } from '../store/useGameStore'
import { usePopHighlight, useShakeOnce, useSwapIn } from '../animations'
import { cn } from '../utils/cn'

const ACTION_VERB: Record<AnalysisResult['recommendation']['action'], string> = {
  vote: '投票',
  kill: '刀人',
  speak: '發言',
  wait: '觀望',
}

function confWord(c: number): { text: string; tone: string } {
  if (c >= 0.7) return { text: '高', tone: 'text-safe' }
  if (c >= 0.5) return { text: '中', tone: 'text-primary' }
  return { text: '低', tone: 'text-muted' }
}

export function StrategyPanel({ className }: { className?: string }) {
  const analysis = useGameStore((s) => s.analysis)

  const contentRef = useRef<HTMLDivElement>(null)
  const numberRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLSpanElement>(null)
  const riskRef = useRef<HTMLDivElement>(null)

  const headline = analysis?.recommendation.headline ?? ''
  const target = analysis?.recommendation.target

  useSwapIn(contentRef, headline)
  usePopHighlight(numberRef, glowRef, `${headline}#${target ?? '-'}`)

  // Risk shake: bump a counter only when the recommendation changes AND there is risk.
  const [shakeKey, setShakeKey] = useState(0)
  const prev = useRef('')
  useEffect(() => {
    const hasRisk = (analysis?.risks.length ?? 0) > 0
    if (headline && headline !== prev.current && hasRisk) setShakeKey((k) => k + 1)
    prev.current = headline
  }, [analysis, headline])
  useShakeOnce(riskRef, shakeKey)

  const [showAdvanced, setShowAdvanced] = useState(false)

  if (!analysis) {
    return (
      <section className={cn('card-surface p-4', className)}>
        <p className="text-sm text-muted">尚無建議</p>
      </section>
    )
  }

  const conf = confWord(analysis.recommendation.confidence)
  const rec = analysis.recommendation
  const topWolves = Object.entries(analysis.worlds.wolfProb)
    .map(([k, v]) => [Number(k), v] as [number, number])
    .filter(([, v]) => v > 0.001)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
  const factLines = analysis.speechStrategy.lines.filter((l) => l.kind === 'fact')

  return (
    <section className={cn('card-surface flex flex-col p-4', className)}>
      <div ref={contentRef} className="flex flex-col gap-3">
        {/* headline */}
        <div className="flex items-center gap-3">
          <div ref={numberRef} className="relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-primary/15">
            <span className="pointer-events-none absolute inset-0 rounded-2xl bg-primary/40 opacity-0" ref={glowRef} />
            {target != null ? (
              <span className="relative text-3xl font-extrabold text-primary tabular-nums">{target}</span>
            ) : (
              <span className="relative text-xl font-bold text-primary">{ACTION_VERB[rec.action]}</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs text-muted">{ACTION_VERB[rec.action]}建議</div>
            <div className="truncate text-xl font-extrabold text-ink">{rec.headline}</div>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.round(rec.confidence * 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted">
                信心 <b className={conf.tone}>{conf.text}</b>
              </span>
            </div>
          </div>
        </div>

        {/* reasons */}
        {analysis.reasonChain.length > 0 && (
          <div>
            <div className="mb-1 text-xs font-semibold text-muted">理由</div>
            <ol className="space-y-1">
              {analysis.reasonChain.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm text-ink">
                  <span className="shrink-0 font-bold text-primary">{i + 1}.</span>
                  <span>{r}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* risk strip */}
        {analysis.risks.length > 0 && (
          <div
            ref={riskRef}
            className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2"
          >
            <div className="text-xs font-semibold text-danger">⚠ 主要風險</div>
            <ul className="mt-0.5 space-y-0.5">
              {analysis.risks.map((r, i) => (
                <li key={i} className="text-xs text-danger/90">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* forbidden lines */}
        {analysis.forbiddenLines.length > 0 && (
          <div>
            <div className="mb-1 text-xs font-semibold text-muted">不要說</div>
            <ul className="space-y-1">
              {analysis.forbiddenLines.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm text-ink/90">
                  <span className="shrink-0 text-danger">✕</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* speech */}
        <div className="rounded-xl bg-card-2 p-3">
          <div className="text-xs font-semibold text-muted">發言（約 20 秒）</div>
          <p className="mt-1 text-sm leading-relaxed text-ink">{analysis.speechStrategy.shortScript}</p>
          <div className="mt-1.5 text-[11px] text-muted">目標：{analysis.speechStrategy.goal}</div>
        </div>
      </div>

      {/* advanced (collapsed by default — never on the main glance) */}
      <button
        type="button"
        onClick={() => setShowAdvanced((v) => !v)}
        className="mt-3 self-start text-xs text-muted underline-offset-2 hover:underline no-select"
      >
        {showAdvanced ? '收起進階分析' : '展開進階分析'}
      </button>
      {showAdvanced && (
        <div className="mt-2 space-y-3 rounded-xl border border-line bg-card-2 p-3 text-xs">
          {analysis.speechStrategy.backupScript && (
            <p className="text-muted">備用：{analysis.speechStrategy.backupScript}</p>
          )}

          {/* hypothesis / possible-world summary */}
          <div>
            <div className="mb-1 font-semibold text-ink">推理（{analysis.worlds.level}）</div>
            <p className="text-muted">
              可行世界 {analysis.worlds.feasible}/{analysis.worlds.considered}
            </p>
            {topWolves.length > 0 && (
              <p className="text-muted">
                疑狼機率：
                {topWolves.map(([id, p]) => `${id}=${Math.round(p * 100)}%`).join('、')}
              </p>
            )}
            {analysis.worlds.contradictions.map((c, i) => (
              <p key={`c${i}`} className="text-danger/90">
                ⚠ {c}
              </p>
            ))}
            {analysis.worlds.missingEvidence.map((c, i) => (
              <p key={`mi${i}`} className="text-muted">
                ? {c}
              </p>
            ))}
          </div>

          {/* action evaluation */}
          {analysis.actions.length > 0 && (
            <div>
              <div className="mb-1 font-semibold text-ink">行動評估</div>
              {analysis.actions.slice(0, 4).map((a, i) => (
                <div key={i} className="flex items-center justify-between gap-2 text-muted">
                  <span>{a.label}</span>
                  <span className="tabular-nums">
                    益 {Math.round(a.benefit * 100)} / 險 {Math.round(a.risk * 100)}
                    {a.tooEarly ? ' · 太早' : ''}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* evidence audit */}
          {factLines.length > 0 && (
            <div>
              <div className="mb-1 font-semibold text-ink">發言依據（每句對應紀錄）</div>
              {factLines.map((l, i) => (
                <p key={i} className="text-muted">
                  「{l.text}」← {l.evidence.map((e) => e.label).join('、')}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
