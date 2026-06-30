import { useGameStore } from './useGameStore'
import { DAY_ACTIONS, type ActionDef } from '../data/labels'

/**
 * Two-tap recording flow for day speeches:
 *   tap a player (target) + tap an action  ->  one structured event.
 * Works in either order. Requires a current speaker (the actor).
 */
export function useRecorder() {
  const game = useGameStore((s) => s.game)
  const selectedPlayer = useGameStore((s) => s.selectedPlayer)
  const selectedAction = useGameStore((s) => s.selectedAction)
  const record = useGameStore((s) => s.record)
  const selectPlayer = useGameStore((s) => s.selectPlayer)
  const selectAction = useGameStore((s) => s.selectAction)

  const speaker = game?.currentSpeaker

  const tapAction = (def: ActionDef, roleClaim?: import('../types').Role) => {
    if (speaker == null) return
    if (!def.needsTarget) {
      record({ type: def.type, actor: speaker, roleClaim })
      return
    }
    if (selectedPlayer != null) {
      record({ type: def.type, actor: speaker, target: selectedPlayer })
    } else {
      selectAction(selectedAction === def.type ? null : def.type)
    }
  }

  const tapPlayer = (id: number) => {
    if (selectedAction && speaker != null) {
      const def = DAY_ACTIONS.find((a) => a.type === selectedAction)
      if (def?.needsTarget) {
        record({ type: def.type, actor: speaker, target: id })
        return
      }
    }
    selectPlayer(selectedPlayer === id ? null : id)
  }

  return {
    speaker,
    selectedPlayer,
    selectedAction,
    needSpeaker: speaker == null,
    tapAction,
    tapPlayer,
  }
}
