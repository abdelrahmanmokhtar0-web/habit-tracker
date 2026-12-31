import { actions, store } from '../../data/app.ts'
import { createBackup, serializeBackup } from '../../domain/backup.ts'
import { calendarDay } from '../../domain/day.ts'

/**
 * Hands a backup file to the user: the share sheet where there is one (on iPhone, "Save to
 * Files"), or a download. Must run directly from a tap. Returns whether a copy was taken.
 */
export async function takeBackup(): Promise<boolean> {
  const { settings, habits, logs } = store.view
  const now = new Date()
  const entries = [...logs.values()].flatMap((log) => [...log.values()])
  const text = serializeBackup(createBackup(settings, habits, entries, now.getTime()))
  const file = new File([text], `habits-backup-${calendarDay(now)}.json`, { type: 'application/json' })

  if (!(await share(file))) return false
  actions.editSettings({ lastBackupAt: now.getTime(), backupSnoozedUntil: null })
  return true
}

async function share(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (error) {
      // Closing the share sheet is an answer. Anything else falls back to a download.
      if (error instanceof DOMException && error.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
