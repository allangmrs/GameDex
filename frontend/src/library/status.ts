import type { LibraryStatus } from '../api/library.ts'

export const statusPresentation = {
  NEVER_PLAYED: { label: 'Nunca jogado', className: 'status-nunca-jogado' },
  BACKLOG: { label: 'Backlog', className: 'status-backlog' },
  PLAYING: { label: 'Jogando', className: 'status-jogando' },
  COMPLETED: { label: 'Zerado', className: 'status-zerado' },
  COMPLETED_100_PERCENT: { label: '100%', className: 'status-100' },
} satisfies Record<LibraryStatus, { label: string; className: string }>
