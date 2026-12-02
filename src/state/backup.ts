import { PROGRESS_VERSION, migrateProgress, type ProgressData } from './progress-logic.ts'
import type { ThemePreference } from './settings.ts'

export interface SettingsBackup {
  theme: ThemePreference
  fourColorDeck: boolean
}

/** The file written by "Export progress". */
export interface BackupFile {
  app: 'outsmart'
  kind: 'progress'
  version: number
  exportedAt: string
  progress: ProgressData
  settings: SettingsBackup
}

export type ImportResult =
  | { ok: true; progress: ProgressData; settings: SettingsBackup | null; exportedAt: string | null }
  | { ok: false; error: string }

/** A readable JSON backup of everything Outsmart stores. */
export function exportBackup(progress: ProgressData, settings: SettingsBackup, now: Date): string {
  const file: BackupFile = {
    app: 'outsmart',
    kind: 'progress',
    version: PROGRESS_VERSION,
    exportedAt: now.toISOString(),
    progress,
    settings,
  }
  return JSON.stringify(file, null, 2)
}

export const backupFileName = (today: string) => `outsmart-progress-${today}.json`

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function readSettings(v: unknown): SettingsBackup | null {
  if (!isObj(v)) return null
  const theme = v.theme === 'dark' || v.theme === 'light' || v.theme === 'system' ? v.theme : null
  if (!theme || typeof v.fourColorDeck !== 'boolean') return null
  return { theme, fourColorDeck: v.fourColorDeck }
}

/**
 * Read a backup file. Accepts our own export and, for people who copied it
 * by hand, the raw saved state ({ state, version }). Every field goes through
 * the same migration as stored data, so a hand-edited file can't break the app.
 */
export function parseBackup(text: string): ImportResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return {
      ok: false,
      error: 'This file isn’t valid JSON. Choose the file you exported from Outsmart.',
    }
  }
  if (!isObj(data)) return { ok: false, error: 'This file isn’t an Outsmart backup.' }

  if (data.app === 'outsmart') {
    if (typeof data.version === 'number' && data.version > PROGRESS_VERSION) {
      return {
        ok: false,
        error: 'This backup comes from a newer version of Outsmart. Reload the app and try again.',
      }
    }
    if (!isObj(data.progress)) return { ok: false, error: 'This backup has no progress in it.' }
    return {
      ok: true,
      progress: migrateProgress(data.progress),
      settings: readSettings(data.settings),
      exportedAt:
        typeof data.exportedAt === 'string' && !Number.isNaN(Date.parse(data.exportedAt))
          ? data.exportedAt
          : null,
    }
  }

  // The raw localStorage value, if someone saved that instead.
  if (isObj(data.state) && 'skills' in data.state) {
    return { ok: true, progress: migrateProgress(data.state), settings: null, exportedAt: null }
  }
  return { ok: false, error: 'This file isn’t an Outsmart backup.' }
}
