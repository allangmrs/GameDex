import { libraryStatusSchema } from '../api/library.ts'
import type { LibraryEntry } from '../api/library.ts'

export type LibrarySortCriterion = 'addition' | 'status' | 'title'
export type LibrarySortDirection = 'asc' | 'desc'

const titleCollator = new Intl.Collator('pt-BR', { sensitivity: 'base' })
const statusOrder = libraryStatusSchema.options

export function sortLibraryEntries(
  entries: LibraryEntry[],
  criterion: LibrarySortCriterion,
  direction: LibrarySortDirection,
) {
  const multiplier = direction === 'asc' ? 1 : -1

  return [...entries].sort((first, second) => {
    if (criterion === 'addition') return multiplier * (first.id - second.id)

    const comparison = criterion === 'title'
      ? titleCollator.compare(first.game.title, second.game.title)
      : statusOrder.indexOf(first.status) - statusOrder.indexOf(second.status)

    return multiplier * comparison || second.id - first.id
  })
}
