import type { LibraryEntry } from '../api/library.ts'

export function platformLabel(name: string) {
  return name === 'PC' || name === 'STEAM' ? 'Steam' : name
}

export function entryPlatformLabel({ chosenPlatform, platform }: LibraryEntry) {
  if (chosenPlatform) return platformLabel(chosenPlatform.name)
  if (platform === 'SWITCH') return 'Nintendo Switch'
  if (platform === 'N64') return 'Nintendo 64'
  return platformLabel(platform)
}
