import { useEffect, useState, type ReactNode } from 'react'
import { actions, useData } from '../data/app.ts'
import { CITIES } from '../domain/prayer-times.ts'
import { CITY_IDS, MAX_DAY_END_HOUR, type Theme } from '../domain/types.ts'
import { BackupPanel } from '../features/backup/BackupPanel.tsx'
import { HabitList } from '../features/habits/HabitList.tsx'
import { nightHour } from '../lib/format.ts'
import { isInstalled } from '../lib/platform.ts'
import { keepStorage } from '../lib/storage.ts'
import { Segmented, type Option } from '../ui/Choice.tsx'
import { Stepper } from '../ui/Stepper.tsx'
import { Switch } from '../ui/Switch.tsx'

const THEME_OPTIONS: Option<Theme>[] = [
  { value: 'system', label: 'زي الموبايل' },
  { value: 'light', label: 'فاتح' },
  { value: 'dark', label: 'داكن' },
]
const CITY_OPTIONS = CITY_IDS.map((id) => ({ value: id, label: CITIES[id].name }))

export function Settings() {
  const { settings } = useData()
  const [isKept, setKept] = useState<boolean | null>(null)
  useEffect(() => void keepStorage().then(setKept), [])

  return (
    <div className="grid gap-8 px-5">
      <h1 className="-mb-4 flex min-h-12 items-center text-lg font-semibold">الإعدادات</h1>

      <Section title="العادات">
        <HabitList />
      </Section>

      <Section title="المدينة">
        <Segmented
          label="المدينة"
          value={settings.city}
          options={CITY_OPTIONS}
          onChange={(city) => actions.editSettings({ city })}
        />
        <p className="pt-2 text-sm text-ink-2">لمواقيت الصلاة، بحساب الهيئة المصرية العامة للمساحة.</p>
      </Section>

      <Section title="المظهر">
        <Segmented
          label="المظهر"
          value={settings.theme}
          options={THEME_OPTIONS}
          onChange={(theme) => actions.editSettings({ theme })}
        />
      </Section>

      <Section title="التسجيل">
        <div className="flex min-h-14 items-center justify-between gap-4">
          <span className="text-base">اليوم بيخلص</span>
          <Stepper
            label="اليوم بيخلص"
            value={settings.dayEndHour}
            min={0}
            max={MAX_DAY_END_HOUR}
            onChange={(dayEndHour) => actions.editSettings({ dayEndHour })}
          >
            {nightHour(settings.dayEndHour)}
          </Stepper>
        </div>
        <p className="pb-2 text-sm text-ink-2">
          {settings.dayEndHour === 0
            ? 'أول ما الساعة تيجي 12، التسجيل بيتحسب على اليوم الجديد.'
            : 'أي تسجيل قبل كده بيتحسب على اليوم اللي فات.'}
          {settings.dayEndHour > 4 && ' الفجر بيدخل قبل الميعاد ده أغلب السنة، وساعتها هيظهرلك زرار لفجر اليوم الجديد.'}
        </p>
        <div className="divide-y divide-line border-t border-line">
          <Switch
            label="في المسجد"
            hint="زرار إضافي تحت كل صلاة"
            checked={settings.mosque}
            onChange={(mosque) => actions.editSettings({ mosque })}
          />
          <Switch
            label="الاهتزاز"
            hint="هزة خفيفة مع كل ضغطة، لو الآيفون بيدعمها"
            checked={settings.haptics}
            onChange={(haptics) => actions.editSettings({ haptics })}
          />
        </div>
      </Section>

      <Section title="النسخ الاحتياطي">
        <BackupPanel />
      </Section>

      {!isInstalled && (
        <Section title="التثبيت على الآيفون">
          <ol className="list-inside list-decimal text-base text-ink-2">
            <li>افتح الصفحة دي في Safari.</li>
            <li>اضغط زرار المشاركة، ولو مش ظاهر هتلاقيه جوه زرار •••.</li>
            <li>اختار «إضافة إلى الشاشة الرئيسية»، وبعدها «إضافة».</li>
            <li>افتح التطبيق من أيقونته، وسجّل من هناك دايمًا.</li>
          </ol>
        </Section>
      )}

      <footer className="border-t border-line pt-4 text-sm text-ink-2">
        <p>بياناتك على الجهاز ده بس: من غير حساب ولا سيرفر ولا تتبع.</p>
        <p>
          {isKept
            ? 'المتصفح وافق يحافظ عليها وما يمسحهاش لوحده.'
            : 'المتصفح ما ضمنش إنه يحافظ عليها، فخد نسخة كل شهر.'}
        </p>
        <p className="pt-2 text-ink-3">الإصدار {__APP_VERSION__}</p>
      </footer>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="pb-2 text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}
