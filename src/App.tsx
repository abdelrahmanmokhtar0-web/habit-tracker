import { ChartColumn, Grid3x3, Settings2, SquareCheckBig, type LucideIcon } from 'lucide-react'
import * as m from 'motion/react-m'
import { useEffect, useState } from 'react'
import { store, useData, useDatabase } from './data/app.ts'
import type { Selection } from './features/habits/HabitDock.tsx'
import { fade, pop } from './lib/motion.ts'
import { useTheme } from './lib/theme.ts'
import { useAppUpdate } from './lib/update.ts'
import { Settings } from './screens/Settings.tsx'
import { Stats } from './screens/Stats.tsx'
import { Today } from './screens/Today.tsx'
import { Year } from './screens/Year.tsx'
import { hush, say, Toaster } from './ui/Toaster.tsx'

store.onSaveFailed = () => say('ما قدرتش أحفظ آخر ضغطة. جرّب تاني، ولو اتكررت اقفل التطبيق وافتحه.')

const TABS = [
  { id: 'today', name: 'اليوم', icon: SquareCheckBig },
  { id: 'year', name: 'السنة', icon: Grid3x3 },
  { id: 'stats', name: 'الإحصائيات', icon: ChartColumn },
  { id: 'settings', name: 'الإعدادات', icon: Settings2 },
] as const satisfies readonly { id: string; name: string; icon: LucideIcon }[]

type Tab = (typeof TABS)[number]['id']

export function App() {
  return useDatabase() ? <Shell /> : null
}

function Shell() {
  const { settings } = useData()
  const [tab, setTab] = useState<Tab>('today')
  // Shared by the year and the statistics, so moving between them keeps the habit.
  const [selection, setSelection] = useState<Selection>('all')
  const update = useAppUpdate()
  useTheme(settings.theme)

  useEffect(() => {
    window.scrollTo(0, 0)
    hush()
  }, [tab])

  return (
    <>
      <m.main
        key={tab}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={fade}
        className="mx-auto max-w-app pt-[calc(var(--safe-top)+8px)] pb-[calc(var(--safe-bottom)+var(--tab-bar)+32px)]"
      >
        {tab === 'today' && <Today update={update} />}
        {tab === 'year' && <Year selection={selection} onSelect={setSelection} />}
        {tab === 'stats' && <Stats selection={selection} onSelect={setSelection} />}
        {tab === 'settings' && <Settings />}
      </m.main>
      <nav
        aria-label="الشاشات"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg pb-(--safe-bottom)"
      >
        <div className="mx-auto grid h-(--tab-bar) max-w-app grid-cols-4">
          {TABS.map(({ id, name, icon: Icon }) => (
            <m.button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
              whileTap={{ scale: 0.92 }}
              transition={pop}
              className={`grid place-items-center content-center gap-0.5 text-xs font-medium ${tab === id ? 'text-ink' : 'text-ink-3'}`}
            >
              <Icon size={24} strokeWidth={tab === id ? 2.25 : 1.75} aria-hidden />
              {name}
            </m.button>
          ))}
        </div>
      </nav>
      <Toaster />
    </>
  )
}
