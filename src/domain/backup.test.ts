import { describe, expect, it } from 'vitest'
import { createBackup, isBackupDue, parseBackup, serializeBackup, type Backup } from './backup.ts'
import { defaultHabits, setTarget, stopHabit } from './habit.ts'
import { prayed } from './testing.ts'
import type { Entry, Settings } from './types.ts'

const NOW = Date.UTC(2027, 1, 1, 10)
const DAY = 86_400_000

const settings: Settings = {
  id: 'app',
  city: 'aswan',
  theme: 'dark',
  dayEndHour: 3,
  mosque: false,
  haptics: true,
  firstDay: '2026-12-31',
  firstUseAt: NOW - 32 * DAY,
  lastBackupAt: null,
  backupSnoozedUntil: null,
  installHintDismissed: true,
  updatedAt: 5,
}

const [prayer, gym, creatine, quit] = defaultHabits('2026-12-31', 5)
const habits = [
  prayer!,
  setTarget(gym!, 5, '2027-01-20'),
  stopHabit(creatine!, '2027-01-25'),
  { ...quit!, name: 'اسم من عندي', hidden: true },
]
const entries: Entry[] = [
  prayed('2027-01-01', ['fajr', 'isha'], 'mosque'),
  { habitId: 'gym', day: '2027-01-01', done: true, updatedAt: 6 },
  { habitId: 'quit', day: '2027-01-09', slip: true, updatedAt: 7 },
]

const backup = createBackup(settings, habits, entries, NOW)
const parse = (value: unknown) => parseBackup(JSON.stringify(value))

/** The backup with one thing changed. */
function changed(change: (draft: any) => void): unknown {
  const draft = JSON.parse(serializeBackup(backup))
  change(draft)
  return draft
}

describe('export and import', () => {
  it('brings back exactly what was exported', () => {
    expect(parseBackup(serializeBackup(backup))).toEqual({ ok: true, backup })
  })

  it('carries habits, history and preferences', () => {
    const parsed = parseBackup(serializeBackup(backup)) as { ok: true; backup: Backup }
    expect(parsed.backup.habits).toEqual(habits)
    expect(parsed.backup.entries).toEqual(entries)
    expect(parsed.backup.settings).toMatchObject({ city: 'aswan', dayEndHour: 3, mosque: false, firstDay: '2026-12-31' })
  })

  it('leaves out days whose marks were all taken back', () => {
    const blanks: Entry[] = [
      { habitId: 'gym', day: '2027-01-02', updatedAt: 8 },
      { habitId: 'prayer', day: '2027-01-02', prayers: {}, updatedAt: 9 },
    ]
    expect(createBackup(settings, habits, [...entries, ...blanks], NOW).entries).toEqual(entries)
  })

  it('ignores extra fields', () => {
    const extra = changed((draft) => {
      draft.more = 1
      draft.entries[0].note = 'x'
    })
    expect(parse(extra)).toEqual({ ok: true, backup })
  })

  it('refuses files that are not a backup of this app', () => {
    for (const text of ['', 'مرحبا', '{', '[]', 'null', '5', '{}', '{"app":"other","version":1}']) {
      expect(parseBackup(text)).toEqual({ ok: false, problem: 'unknown-file' })
    }
  })

  it('refuses a backup from a newer version', () => {
    expect(parse(changed((draft) => (draft.version = 2)))).toEqual({ ok: false, problem: 'newer-version' })
  })

  it.each<[string, (draft: any) => void]>([
    ['no habits', (d) => (d.habits = [])],
    ['habits missing', (d) => delete d.habits],
    ['entries missing', (d) => delete d.entries],
    ['settings missing', (d) => delete d.settings],
    ['a repeated habit', (d) => (d.habits[1].id = 'prayer')],
    ['two prayer habits', (d) => (d.habits[1].kind = 'prayer')],
    ['an unknown kind', (d) => (d.habits[1].kind = 'other')],
    ['an empty name', (d) => (d.habits[1].name = '  ')],
    ['an impossible target', (d) => (d.habits[1].targets[0].days = 9)],
    ['a weekly habit without a target', (d) => (d.habits[1].targets = [])],
    ['a stop that ends before it starts', (d) => (d.habits[2].pauses = [{ from: '2027-01-05', to: '2027-01-01' }])],
    ['an impossible date', (d) => (d.entries[0].day = '2027-02-30')],
    ['a time instead of a date', (d) => (d.entries[0].day = '2027-01-01T00:00:00Z')],
    ['a day logged twice', (d) => d.entries.push(d.entries[0])],
    ['an entry of an unknown habit', (d) => (d.entries[0].habitId = 'gone')],
    ['an unknown prayer', (d) => (d.entries[0].prayers = { witr: 'done' })],
    ['an unknown prayer mark', (d) => (d.entries[0].prayers = { fajr: true })],
    ['an unknown city', (d) => (d.settings.city = 'giza')],
    ['a day end at noon', (d) => (d.settings.dayEndHour = 12)],
  ])('refuses a damaged file: %s', (_, change) => {
    expect(parse(changed(change))).toEqual({ ok: false, problem: 'damaged' })
  })
})

describe('monthly backup reminder', () => {
  it('comes 30 days after the first use, or after the last backup', () => {
    const fresh = { ...settings, firstUseAt: NOW }
    expect(isBackupDue(fresh, true, NOW + 29 * DAY)).toBe(false)
    expect(isBackupDue(fresh, true, NOW + 30 * DAY)).toBe(true)
    const backedUp = { ...fresh, lastBackupAt: NOW + 30 * DAY }
    expect(isBackupDue(backedUp, true, NOW + 59 * DAY)).toBe(false)
    expect(isBackupDue(backedUp, true, NOW + 60 * DAY)).toBe(true)
  })

  it('stays quiet with nothing to back up, or while snoozed', () => {
    expect(isBackupDue(settings, false, NOW)).toBe(false)
    expect(isBackupDue({ ...settings, backupSnoozedUntil: NOW + DAY }, true, NOW)).toBe(false)
    expect(isBackupDue({ ...settings, backupSnoozedUntil: NOW }, true, NOW)).toBe(true)
  })
})
