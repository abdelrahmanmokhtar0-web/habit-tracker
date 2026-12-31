import 'fake-indexeddb/auto'
import { liveQuery, type Subscription } from 'dexie'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBackup, parseBackup, serializeBackup } from '../domain/backup.ts'
import { cleanDays, streakOf } from '../domain/streak.ts'
import { PRAYERS } from '../domain/types.ts'
import { Actions } from './actions.ts'
import { ensureSeeded, openDatabase, readAll, type HabitDatabase } from './db.ts'
import { Store } from './store.ts'

const original = process.env.TZ
beforeAll(() => void (process.env.TZ = 'Africa/Cairo'))
afterAll(() => void (process.env.TZ = original))

const TODAY = '2027-01-10'
let names = 0
let name: string
let now: Date
let db: HabitDatabase
let store: Store
let actions: Actions
let subscription: Subscription

/** Opens the app the way the browser does: seed, read, and follow the database. */
async function launch() {
  db = openDatabase(name)
  await ensureSeeded(db, now)
  store = new Store(db)
  actions = new Actions(store, db, () => now)
  await new Promise<void>((resolve) => {
    subscription = liveQuery(() => readAll(db)).subscribe((rows) => {
      if (!rows) return
      store.receive(rows)
      resolve()
    })
  })
}

async function close() {
  await store.saved()
  subscription.unsubscribe()
  db.close()
}

/** Lets the database report back after the last write. */
const settle = async () => {
  await store.saved()
  await new Promise((resolve) => setTimeout(resolve, 30))
}

const saved = (habitId: string, day = TODAY) => db.entries.get([habitId, day])

beforeEach(async () => {
  name = `test-${names++}`
  now = new Date(2027, 0, 10, 14, 0)
  await launch()
})
afterEach(close)

describe('first launch', () => {
  it('starts with the four habits, on the day the user is living', async () => {
    expect(store.view.habits.map((habit) => [habit.id, habit.kind])).toEqual([
      ['prayer', 'prayer'],
      ['gym', 'weekly'],
      ['creatine', 'daily'],
      ['quit', 'quit'],
    ])
    expect(store.view.settings).toMatchObject({ firstDay: TODAY, dayEndHour: 4, city: 'cairo', mosque: true })
    expect(store.habit('gym')!.targets).toEqual([{ from: '2027-01-09', days: 4 }])
  })

  it('counts a first launch after midnight on the evening before', async () => {
    await close()
    name += '-night'
    now = new Date(2027, 0, 11, 1, 30)
    await launch()
    expect(store.view.settings.firstDay).toBe(TODAY)
  })

  it('does not start over on the next launch', async () => {
    actions.toggleDone('creatine', TODAY)
    actions.editHabit('quit', { name: 'اسم جديد' })
    await close()
    now = new Date(2027, 0, 12, 14, 0)
    await launch()
    expect(store.view.settings.firstDay).toBe(TODAY)
    expect(store.view.habits).toHaveLength(4)
    expect(store.habit('quit')!.name).toBe('اسم جديد')
    expect(store.entry('creatine', TODAY)?.done).toBe(true)
  })
})

describe('a tap', () => {
  it('shows at once, before anything is saved', async () => {
    const seen: (boolean | undefined)[] = []
    store.subscribe(() => seen.push(store.entry('creatine', TODAY)?.done))
    actions.toggleDone('creatine', TODAY)
    expect(seen).toEqual([true])
    expect(await saved('creatine')).toBeUndefined()
    await store.saved()
    expect(await saved('creatine')).toMatchObject({ done: true })
  })

  it('does not redraw when the database reports it back', async () => {
    actions.toggleDone('creatine', TODAY)
    const view = store.view
    const listener = vi.fn()
    store.subscribe(listener)
    await settle()
    expect(listener).not.toHaveBeenCalled()
    expect(store.view).toBe(view)
  })

  it('keeps up with fast tapping', async () => {
    for (let i = 0; i < 25; i++) actions.toggleDone('creatine', TODAY)
    for (const prayer of PRAYERS) actions.togglePrayer('prayer', TODAY, prayer)
    expect(store.entry('creatine', TODAY)?.done).toBe(true)
    expect(Object.keys(store.entry('prayer', TODAY)!.prayers!)).toHaveLength(5)
    await settle()
    expect(store.entry('creatine', TODAY)?.done).toBe(true)
    expect((await saved('creatine'))?.done).toBe(true)
    expect(Object.keys((await saved('prayer'))!.prayers!)).toHaveLength(5)
  })

  it('never flickers back while saves are still arriving', async () => {
    const seen: boolean[] = []
    store.subscribe(() => seen.push(Boolean(store.entry('creatine', TODAY)?.done)))
    for (let i = 0; i < 9; i++) {
      actions.toggleDone('creatine', TODAY)
      await new Promise((resolve) => setTimeout(resolve, i % 3))
    }
    await settle()
    expect(seen).toEqual([true, false, true, false, true, false, true, false, true])
  })

  it('can be undone', async () => {
    actions.togglePrayer('prayer', TODAY, 'fajr')
    const undo = actions.toggleMosque('prayer', TODAY, 'dhuhr')!
    expect(store.entry('prayer', TODAY)!.prayers).toEqual({ fajr: 'done', dhuhr: 'mosque' })
    undo()
    expect(store.entry('prayer', TODAY)!.prayers).toEqual({ fajr: 'done' })
    await settle()
    expect((await saved('prayer'))!.prayers).toEqual({ fajr: 'done' })
  })

  it('keeps the prayer when only the mosque is taken back', () => {
    actions.toggleMosque('prayer', TODAY, 'isha')
    actions.toggleMosque('prayer', TODAY, 'isha')
    expect(store.entry('prayer', TODAY)!.prayers).toEqual({ isha: 'done' })
    actions.togglePrayer('prayer', TODAY, 'isha')
    expect(store.entry('prayer', TODAY)!.prayers).toEqual({})
  })

  it('is taken back on screen, and reported, when it could not be saved', async () => {
    const failed = vi.fn()
    store.onSaveFailed = failed
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const put = vi.spyOn(db.Table.prototype, 'put').mockRejectedValue(new Error('disk full'))
    actions.toggleDone('creatine', TODAY)
    expect(store.entry('creatine', TODAY)?.done).toBe(true)
    await store.saved()
    expect(store.entry('creatine', TODAY)?.done).toBeUndefined()
    expect(failed).toHaveBeenCalledOnce()
    put.mockRestore()
    vi.mocked(console.error).mockRestore()
  })

  it('is saved after the connection was dropped in the background', async () => {
    db.close({ disableAutoOpen: false })
    actions.toggleDone('creatine', TODAY)
    await store.saved()
    expect(await saved('creatine')).toMatchObject({ done: true })
  })

  it('still wins when the clock of the phone was set back', async () => {
    actions.toggleDone('creatine', TODAY)
    await settle()
    vi.spyOn(Date, 'now').mockReturnValue(1000)
    actions.toggleDone('creatine', TODAY)
    vi.mocked(Date.now).mockRestore()
    await settle()
    expect(store.entry('creatine', TODAY)?.done).toBeUndefined()
  })
})

describe('which days are open', () => {
  it('locks the future and leaves the past open', async () => {
    expect(actions.toggleDone('creatine', '2027-01-11')).toBeNull()
    expect(actions.togglePrayer('prayer', '2027-01-11', 'fajr')).toBeNull()
    expect(actions.toggleSlip('quit', '2027-01-11')).toBeNull()
    await settle()
    expect(await db.entries.count()).toBe(0)
    expect(actions.toggleDone('creatine', '2026-12-25')).not.toBeNull()
    expect(actions.toggleDone('creatine', TODAY)).not.toBeNull()
  })

  it('opens the next day at 4 AM', () => {
    now = new Date(2027, 0, 11, 3, 59)
    expect(actions.toggleDone('creatine', '2027-01-11')).toBeNull()
    now = new Date(2027, 0, 11, 4, 0)
    expect(actions.toggleDone('creatine', '2027-01-11')).not.toBeNull()
  })

  it('opens only the Fajr of the new day when it is due before the day ends', () => {
    actions.editSettings({ dayEndHour: 6 })
    now = new Date(2027, 0, 11, 5, 40)
    expect(actions.togglePrayer('prayer', '2027-01-11', 'dhuhr')).toBeNull()
    expect(actions.togglePrayer('prayer', '2027-01-12', 'fajr')).toBeNull()
    expect(actions.togglePrayer('prayer', '2027-01-11', 'fajr')).not.toBeNull()
  })
})

describe('starting over', () => {
  it('resets the counter only, and can be undone', async () => {
    actions.editHabit('quit', { startDay: '2026-12-01' })
    const days = () => cleanDays(store.habit('quit')!, store.view.logs.get('quit')!, TODAY)
    expect(days()).toEqual({ current: 40, longest: 40, total: 40 })
    const undo = actions.toggleSlip('quit', TODAY)!
    expect(days()).toEqual({ current: 0, longest: 40, total: 40 })
    await settle()
    expect(days()).toEqual({ current: 0, longest: 40, total: 40 })
    undo()
    expect(days()).toEqual({ current: 40, longest: 40, total: 40 })
  })
})

describe('managing habits', () => {
  it('adds, edits, stops and resumes', async () => {
    actions.addHabit({ kind: 'weekly', name: '  مشي   خفيف ', icon: 'footprints', target: 3 })
    const added = store.view.habits.at(-1)!
    expect(added).toMatchObject({ name: 'مشي خفيف', order: 4, startDay: TODAY, targets: [{ days: 3 }] })

    actions.editHabit(added.id, { name: 'مشي', target: 5 })
    expect(store.habit(added.id)).toMatchObject({ name: 'مشي', targets: [{ days: 5 }] })
    actions.editHabit(added.id, { name: '   ' })
    expect(store.habit(added.id)!.name).toBe('مشي')

    actions.stopHabit(added.id)
    expect(store.habit(added.id)!.pauses).toEqual([{ from: TODAY, to: null }])
    now = new Date(2027, 0, 15, 14, 0)
    actions.resumeHabit(added.id)
    expect(store.habit(added.id)!.pauses).toEqual([{ from: TODAY, to: '2027-01-14' }])
    await settle()
    expect(await db.habits.get(added.id)).toMatchObject({ name: 'مشي', pauses: [{ to: '2027-01-14' }] })
  })

  it('moves a habit up and down, and stops at the ends', () => {
    const order = () => store.view.habits.map((habit) => habit.id)
    actions.moveHabit('creatine', -1)
    expect(order()).toEqual(['prayer', 'creatine', 'gym', 'quit'])
    actions.moveHabit('prayer', -1)
    actions.moveHabit('quit', 1)
    expect(order()).toEqual(['prayer', 'creatine', 'gym', 'quit'])
  })

  it('hides without losing anything', () => {
    actions.toggleSlip('quit', TODAY)
    actions.setHidden('quit', true)
    expect(store.habit('quit')!.hidden).toBe(true)
    expect(store.entry('quit', TODAY)?.slip).toBe(true)
  })

  it('deletes an added habit with its history, and brings both back', async () => {
    actions.addHabit({ kind: 'daily', name: 'قراءة', icon: 'book' })
    const { id } = store.view.habits.at(-1)!
    actions.toggleDone(id, TODAY)
    actions.toggleDone(id, '2027-01-09')
    actions.toggleDone('creatine', TODAY)
    const undo = (await actions.deleteHabit(id))!
    await settle()
    expect(store.habit(id)).toBeUndefined()
    expect(await db.entries.count()).toBe(1)
    await undo()
    await settle()
    expect(streakOf(store.habit(id)!, store.view.logs.get(id)!, TODAY).current).toBe(2)
  })

  it('does not delete the habits the app came with', async () => {
    expect(await actions.deleteHabit('gym')).toBeNull()
    expect(store.habit('gym')).toBeDefined()
  })
})

describe('backup', () => {
  const file = () => {
    const { settings, habits, logs } = store.view
    return serializeBackup(createBackup(settings, habits, [...logs.values()].flatMap((log) => [...log.values()]), now.getTime()))
  }

  it('moves everything to a new phone', async () => {
    actions.toggleMosque('prayer', TODAY, 'fajr')
    actions.toggleDone('gym', '2027-01-09')
    actions.toggleSlip('quit', '2027-01-08')
    actions.editHabit('gym', { target: 6 })
    actions.editSettings({ city: 'aswan', dayEndHour: 5 })
    actions.addHabit({ kind: 'quit', name: 'تاني', icon: 'leaf' })
    const text = file()
    const before = store.view
    await close()

    name += '-new-phone'
    await launch()
    expect(store.view.logs.get('gym')!.size).toBe(0)
    const parsed = parseBackup(text)
    if (!parsed.ok) throw new Error(parsed.problem)
    await actions.restore(parsed.backup)
    await settle()

    const strip = <T extends { updatedAt: number }>({ updatedAt: _, ...rest }: T) => rest
    expect(store.view.habits.map(strip)).toEqual(before.habits.map(strip))
    expect(store.view.settings).toMatchObject({ city: 'aswan', dayEndHour: 5, lastBackupAt: now.getTime() })
    for (const [id, log] of before.logs) {
      expect([...store.view.logs.get(id)!.values()].map(strip)).toEqual([...log.values()].map(strip))
    }
  })

  it('replaces what was there, and can be undone', async () => {
    const empty = parseBackup(file())
    if (!empty.ok) throw new Error(empty.problem)
    actions.toggleDone('creatine', TODAY)
    actions.addHabit({ kind: 'daily', name: 'قراءة', icon: 'book' })
    const undo = await actions.restore(empty.backup)
    await settle()
    expect(store.view.habits).toHaveLength(4)
    expect(store.entry('creatine', TODAY)).toBeUndefined()
    await undo()
    await settle()
    expect(store.view.habits).toHaveLength(5)
    expect(store.entry('creatine', TODAY)?.done).toBe(true)
  })

  it('changes nothing when it fails half way', async () => {
    const backup = parseBackup(file())
    if (!backup.ok) throw new Error(backup.problem)
    actions.toggleDone('creatine', TODAY)
    const broken = { ...backup.backup, habits: [...backup.backup.habits, backup.backup.habits[0]!] }
    await expect(actions.restore(broken)).rejects.toThrow()
    await settle()
    expect(store.entry('creatine', TODAY)?.done).toBe(true)
    expect((await saved('creatine'))?.done).toBe(true)
  })
})
