import { useRef } from 'react'
import type { Role } from '../types'
import { DAY_ACTIONS, type ActionDef } from '../data/labels'
import { useGameStore } from '../store/useGameStore'
import { useRecorder } from '../store/useRecorder'
import { useFlashGlow } from '../animations'
import { cn } from '../utils/cn'

const TONE_BORDER: Record<ActionDef['tone'], string> = {
  danger: 'border-danger/40 text-danger',
  safe: 'border-safe/40 text-safe',
  primary: 'border-primary/40 text-primary',
  god: 'border-god/40 text-god',
  neutral: 'border-line text-ink',
}
const TONE_GLOW: Record<ActionDef['tone'], string> = {
  danger: 'bg-danger/30',
  safe: 'bg-safe/30',
  primary: 'bg-primary/30',
  god: 'bg-god/30',
  neutral: 'bg-white/20',
}

const CLAIM_ROLES: Role[] = ['seer', 'witch', 'hunter', 'villager']

interface ActionAreaProps {
  def: ActionDef
  selected: boolean
  disabled: boolean
  flashKey: number
  onTap: () => void
}

function ActionArea({ def, selected, disabled, flashKey, onTap }: ActionAreaProps) {
  const glow = useRef<HTMLSpanElement>(null)
  useFlashGlow(glow, flashKey)
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onTap}
      className={cn(
        'relative flex flex-col items-start justify-center overflow-hidden rounded-xl border bg-card-2 px-3 py-2.5 text-left no-select transition-colors active:opacity-80',
        TONE_BORDER[def.tone],
        selected && 'ring-2 ring-primary',
        disabled && 'opacity-40',
      )}
    >
      <span ref={glow} className={cn('pointer-events-none absolute inset-0 opacity-0', TONE_GLOW[def.tone])} />
      <span className="relative text-sm font-semibold">{def.label}</span>
      <span className="relative text-[11px] text-muted">{def.hint}</span>
    </button>
  )
}

export function ActionPanel() {
  const game = useGameStore((s) => s.game)
  const actionSticky = useGameStore((s) => s.actionSticky)
  const setActionSticky = useGameStore((s) => s.setActionSticky)
  const { speaker, selectedPlayer, selectedAction, needSpeaker, tapAction } = useRecorder()

  const events = game?.events ?? []
  const lastEvent = events[events.length - 1]
  const flashFor = (t: string) => (lastEvent?.type === t ? events.length : 0)

  const targetActions = DAY_ACTIONS.filter((a) => a.type !== 'claim_role')
  const claimDef = DAY_ACTIONS.find((a) => a.type === 'claim_role')!

  return (
    <section className="card-surface p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">記錄發言</h3>
        <div className="flex items-center gap-2">
          {speaker != null && (
            <span className="text-xs text-muted">
              發言者 <b className="text-primary">{speaker}</b>
            </span>
          )}
          <button
            type="button"
            onClick={() => setActionSticky(!actionSticky)}
            aria-pressed={actionSticky}
            className={cn(
              'rounded-lg border px-2 py-1 text-[11px] font-medium no-select',
              actionSticky ? 'border-primary bg-primary/15 text-primary' : 'border-line bg-card-2 text-muted',
            )}
          >
            連發{actionSticky ? '中' : ''}
          </button>
        </div>
      </div>

      {needSpeaker ? (
        <p className="rounded-lg bg-primary/10 px-3 py-2 text-xs text-primary">
          先在上方選「發言者」，再點玩家、點動作。
        </p>
      ) : (
        <p className="mb-2 text-xs text-muted">
          {actionSticky && selectedAction
            ? `連發「${DAY_ACTIONS.find((a) => a.type === selectedAction)?.label}」中，連點多位玩家`
            : selectedAction && selectedPlayer == null
              ? `已選「${DAY_ACTIONS.find((a) => a.type === selectedAction)?.label}」，點一位玩家`
              : selectedPlayer != null
                ? `已選玩家 ${selectedPlayer}，點下面動作`
                : '先點玩家再點動作，或開「連發」先選動作'}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {targetActions.map((def) => (
          <ActionArea
            key={def.type}
            def={def}
            selected={selectedAction === def.type}
            disabled={needSpeaker}
            flashKey={flashFor(def.type)}
            onTap={() => tapAction(def)}
          />
        ))}
      </div>

      <div className="mt-3 rounded-xl border border-god/30 bg-card-2 p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-sm font-semibold text-god">跳身份</span>
          <span className="text-[11px] text-muted">點角色 = 該發言者自報身份</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CLAIM_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              disabled={needSpeaker}
              onClick={() => tapAction(claimDef, r)}
              className={cn(
                'rounded-lg border border-god/40 bg-card px-3 py-1.5 text-sm text-god no-select active:opacity-80',
                needSpeaker && 'opacity-40',
              )}
            >
              跳{({ seer: '預言家', witch: '女巫', hunter: '獵人', villager: '平民' } as Record<string, string>)[r]}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
