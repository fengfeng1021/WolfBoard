import type { BoardId, Role } from '../types'

export interface BoardConfig {
  id: BoardId
  name: string
  playerCount: number
  /** Role -> count on this board. */
  composition: Partial<Record<Role, number>>
  /** How many wolves there are in total (used by engine constraints). */
  wolfCount: number
  /** Power-role gods present on this board. */
  gods: Role[]
}

export const BOARDS: Record<BoardId, BoardConfig> = {
  '9-standard': {
    id: '9-standard',
    name: '9 人標準局',
    playerCount: 9,
    composition: {
      werewolf: 3,
      seer: 1,
      witch: 1,
      hunter: 1,
      villager: 3,
    },
    wolfCount: 3,
    gods: ['seer', 'witch', 'hunter'],
  },
}

export const DEFAULT_BOARD: BoardId = '9-standard'

/** The roles a human player can pick for themselves on the setup screen. */
export const SELECTABLE_ROLES: Role[] = [
  'werewolf',
  'seer',
  'witch',
  'hunter',
  'villager',
]
