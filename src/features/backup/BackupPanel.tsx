import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { actions, useData, useToday } from '../../data/app.ts'
import { parseBackup, type Backup, type BackupProblem } from '../../domain/backup.ts'
import { calendarDay, daysBetween } from '../../domain/day.ts'
import { days, habitsCount, shortDate } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Confirm } from '../../ui/Confirm.tsx'
import { say } from '../../ui/Toaster.tsx'
import { takeBackup } from './files.ts'

const PROBLEMS: Record<BackupProblem, string> = {
  'unknown-file': 'الملف ده مش نسخة من التطبيق.',
  'newer-version': 'النسخة دي من إصدار أحدث. حدّث التطبيق الأول.',
  damaged: 'الملف ناقص أو فيه حاجة متغيرة، فما رجّعتش منه حاجة.',
}

export function BackupPanel() {
  const { settings } = useData()
  const today = useToday()
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [isAsking, setAsking] = useState(false)

  const read = async (file: File) => {
    const parsed = parseBackup(await file.text())
    if (!parsed.ok) return say(PROBLEMS[parsed.problem])
    setBackup(parsed.backup)
    setAsking(true)
  }

  const restore = async () => {
    setAsking(false)
    try {
      const undo = await actions.restore(backup!)
      say('النسخة رجعت', () => void undo())
    } catch (error) {
      console.error(error)
      say('النسخة ما رجعتش، وبياناتك زي ما هي')
    }
  }

  return (
    <>
      <p className="pb-3 text-sm text-ink-2">
        {settings.lastBackupAt === null
          ? 'لسه ما خدتش نسخة. '
          : `آخر نسخة: ${ago(daysBetween(calendarDay(new Date(settings.lastBackupAt)), calendarDay(new Date())))}. `}
        النسخة ملف فيه كل بياناتك ومش مقفول بكلمة سر، فاحفظه في مكان يخصك.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          look="solid"
          onClick={async () => {
            if (await takeBackup()) say('النسخة اتحفظت')
          }}
        >
          <Download size={18} aria-hidden /> خد نسخة
        </Button>
        <Button onClick={() => input.current!.click()}>
          <Upload size={18} aria-hidden /> رجّع نسخة
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="ملف النسخة"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Lets the same file be picked again.
          event.target.value = ''
          if (file) void read(file)
        }}
      />
      <Confirm
        open={isAsking}
        onClose={() => setAsking(false)}
        title="ترجّع النسخة دي؟"
        action="رجّعها"
        onConfirm={() => void restore()}
      >
        {backup && (
          <>
            نسخة {shortDate(calendarDay(new Date(backup.exportedAt)), today)}، وفيها {habitsCount(backup.habits.length)} و
            {days(new Set(backup.entries.map((entry) => entry.day)).size)} متسجلين. هتاخد مكان كل اللي على التطبيق دلوقتي.
          </>
        )}
      </Confirm>
    </>
  )
}

const ago = (count: number) => (count <= 0 ? 'النهارده' : count === 1 ? 'إمبارح' : `من ${days(count)}`)
