import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { actions, useData, useNow } from '../../data/app.ts'
import { isBackupDue, isBlank } from '../../domain/backup.ts'
import { isStopped } from '../../domain/habit.ts'
import { dayWithEarlyFajr } from '../../domain/prayer-times.ts'
import { nightHour, weekdayName } from '../../lib/format.ts'
import { isInstalled, isIOS } from '../../lib/platform.ts'
import { useAppUpdate } from '../../lib/update.ts'
import { Button, IconButton } from '../../ui/Button.tsx'
import { say } from '../../ui/Toaster.tsx'
import { takeBackup } from '../backup/files.ts'

const DAY_MS = 86_400_000

/** At most one message at the top of the day, the most pressing first. */
export function Notices() {
  const { settings, habits, logs } = useData()
  const now = useNow()
  const update = useAppUpdate()

  const early = dayWithEarlyFajr(settings.city, now, settings.dayEndHour)
  const prayer = habits.find((habit) => habit.kind === 'prayer' && !isStopped(habit))
  if (early && prayer && !logs.get(prayer.id)?.get(early)?.prayers?.fajr) {
    return (
      <Notice
        action={`سجّل فجر ${weekdayName(early)}`}
        onAction={() => say('اتسجل: الفجر', actions.togglePrayer(prayer.id, early, 'fajr'))}
      >
        الفجر دخل، واليوم الجديد بيبدأ {nightHour(settings.dayEndHour)}.
      </Notice>
    )
  }

  if (update) {
    return (
      <Notice action="حدّث" onAction={update}>
        فيه نسخة جديدة من التطبيق.
      </Notice>
    )
  }

  if (isIOS && !isInstalled && !settings.installHintDismissed) {
    return (
      <Notice onDismiss={() => actions.editSettings({ installHintDismissed: true })}>
        ضيف التطبيق للشاشة الرئيسية قبل ما تبدأ: زرار المشاركة، وبعدها «إضافة إلى الشاشة الرئيسية». اللي تسجّله هنا في
        Safari مش هيتنقل معاه.
      </Notice>
    )
  }

  const hasEntries = [...logs.values()].some((log) => [...log.values()].some((entry) => !isBlank(entry)))
  if (isBackupDue(settings, hasEntries, now.getTime())) {
    return (
      <Notice
        action="خد نسخة"
        onAction={async () => {
          if (await takeBackup()) say('النسخة اتحفظت')
        }}
        onDismiss={() => {
          say('هفكّرك بعد 3 أيام', actions.editSettings({ backupSnoozedUntil: now.getTime() + 3 * DAY_MS }))
        }}
      >
        {settings.lastBackupAt ? 'عدّى شهر على آخر نسخة احتياطية.' : 'بقالك شهر من غير نسخة احتياطية.'}
      </Notice>
    )
  }

  return null
}

interface NoticeProps {
  children: ReactNode
  action?: string
  onAction?: () => void
  onDismiss?: () => void
}

function Notice({ children, action, onAction, onDismiss }: NoticeProps) {
  return (
    <aside className="flex items-center gap-1 rounded-control border border-line py-1 ps-4 pe-1">
      <p className="flex-1 py-2 text-sm">{children}</p>
      {action && (
        <Button look="solid" className="min-h-11 shrink-0 text-sm" onClick={onAction}>
          {action}
        </Button>
      )}
      {onDismiss && (
        <IconButton label="بعدين" className="text-ink-3" onClick={onDismiss}>
          <X size={20} />
        </IconButton>
      )}
    </aside>
  )
}
