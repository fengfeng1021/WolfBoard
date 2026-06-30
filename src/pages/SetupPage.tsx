import { useState } from 'react'
import type { Role, Rules } from '../types'
import { BOARDS } from '../data/board'
import { ROLE_LABEL } from '../data/labels'
import { useGameStore } from '../store/useGameStore'
import { DEFAULT_RULES } from '../engine/factory'
import { prefersReducedMotion, Reveal } from '../animations'
import { NumberGrid } from '../components/NumberGrid'
import { RolePicker } from '../components/RolePicker'
import { Toggle } from '../components/Toggle'
import { cn } from '../utils/cn'

const MY_ROLES: Role[] = ['villager', 'seer', 'witch', 'hunter', 'werewolf']
const MAX_PARTNERS = 2

export function SetupPage() {
  const newGame = useGameStore((s) => s.newGame)
  const board = BOARDS['9-standard']

  const [myNumber, setMyNumber] = useState<number | null>(null)
  const [myRole, setMyRole] = useState<Role>('villager')
  const [partners, setPartners] = useState<number[]>([])
  const [rules, setRules] = useState<Rules>({ ...DEFAULT_RULES })
  const [perf, setPerf] = useState<boolean>(prefersReducedMotion())

  const isWolf = myRole === 'werewolf'

  const pickMyNumber = (n: number) => {
    setMyNumber(n)
    setPartners((prev) => prev.filter((x) => x !== n))
  }

  const pickRole = (r: Role) => {
    setMyRole(r)
    if (r !== 'werewolf') setPartners([])
  }

  const togglePartner = (n: number) => {
    setPartners((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n)
      if (prev.length >= MAX_PARTNERS) return prev
      return [...prev, n]
    })
  }

  const setRule = (patch: Partial<Rules>) => setRules((r) => ({ ...r, ...patch }))

  const canStart = myNumber != null

  const start = () => {
    if (myNumber == null) return
    newGame({
      board: '9-standard',
      myNumber,
      myRole,
      wolfPartners: partners,
      rules,
      performanceMode: perf,
    })
  }

  return (
    <div className="min-h-[100dvh] bg-bg pb-28 pt-safe">
      <div className="mx-auto w-full max-w-xl px-4">
        <Reveal>
          <div className="flex items-center gap-3 py-5">
            <img src="/icon.svg" alt="" className="h-11 w-11" />
            <div>
              <h1 className="text-xl font-extrabold text-ink">WolfBoard</h1>
              <p className="text-xs text-muted">狼人殺推理板 · 快速記錄 · 即時建議</p>
            </div>
          </div>
        </Reveal>

        <div className="space-y-4">
          {/* Board */}
          <Reveal>
            <section className="card-surface p-4">
              <SectionTitle index={1} title="選場板" />
              <div className="flex items-center justify-between rounded-xl border border-primary bg-primary/10 px-3 py-3">
                <div>
                  <div className="font-semibold text-ink">{board.name}</div>
                  <div className="text-xs text-muted">3 狼 · 預言家 / 女巫 / 獵人 · 3 民</div>
                </div>
                <span className="chip bg-primary text-black">9 人</span>
              </div>
            </section>
          </Reveal>

          {/* My number */}
          <Reveal>
            <section className="card-surface p-4">
              <SectionTitle index={2} title="我的座號" hint={myNumber ? `已選 ${myNumber}` : '必選'} />
              <NumberGrid count={board.playerCount} selected={myNumber ? [myNumber] : []} onToggle={pickMyNumber} />
            </section>
          </Reveal>

          {/* My role */}
          <Reveal>
            <section className="card-surface p-4">
              <SectionTitle index={3} title="我的身份" />
              <RolePicker value={myRole} roles={MY_ROLES} onPick={pickRole} />
              <p className="mt-2 text-xs text-muted">
                目前：<b className="text-primary">{ROLE_LABEL[myRole]}</b>
                {isWolf && '（狼人可在下方標記隊友）'}
              </p>
            </section>
          </Reveal>

          {/* Wolf partners */}
          {isWolf && (
            <Reveal>
              <section className="card-surface p-4">
                <SectionTitle index={4} title="狼隊友" hint={`${partners.length}/${MAX_PARTNERS}`} />
                <NumberGrid
                  count={board.playerCount}
                  selected={partners}
                  onToggle={togglePartner}
                  disabled={myNumber ? [myNumber] : []}
                />
                <p className="mt-2 text-xs text-muted">選 0～2 位你已知的狼隊友（看你局上知道多少）。</p>
              </section>
            </Reveal>
          )}

          {/* Rules */}
          <Reveal>
            <section className="card-surface space-y-2 p-4">
              <SectionTitle index={isWolf ? 5 : 4} title="規則" />
              <Toggle
                checked={rules.allowWolfSelfKill}
                onChange={(v) => setRule({ allowWolfSelfKill: v })}
                label="狼可以自刀"
                hint="狼隊晚上能刀自己人"
              />
              <Toggle
                checked={rules.witchCanSelfSaveFirstNight}
                onChange={(v) => setRule({ witchCanSelfSaveFirstNight: v })}
                label="女巫首夜可自救"
              />
              <Toggle
                checked={rules.hunterCanShootWhenPoisoned}
                onChange={(v) => setRule({ hunterCanShootWhenPoisoned: v })}
                label="獵人被毒可開槍"
              />
              <Toggle
                checked={rules.hiddenRoles}
                onChange={(v) => setRule({ hiddenRoles: v })}
                label="暗牌局"
                hint="身份不公開"
              />
            </section>
          </Reveal>

          {/* Performance */}
          <Reveal>
            <section className="card-surface p-4">
              <SectionTitle index={isWolf ? 6 : 5} title="顯示" />
              <Toggle checked={perf} onChange={setPerf} label="省電模式" hint="減少動畫，省電更順" />
            </section>
          </Reveal>
        </div>
      </div>

      {/* sticky start */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 px-4 py-3 pb-safe backdrop-blur">
        <div className="mx-auto max-w-xl">
          <button
            type="button"
            disabled={!canStart}
            onClick={start}
            className={cn('btn-primary w-full py-3 text-base', !canStart && 'opacity-40')}
          >
            {canStart ? '開始遊戲' : '請先選座號'}
          </button>
        </div>
      </div>
    </div>
  )
}

function SectionTitle({ index, title, hint }: { index: number; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-primary/20 text-[11px] text-primary">
          {index}
        </span>
        {title}
      </h2>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  )
}
