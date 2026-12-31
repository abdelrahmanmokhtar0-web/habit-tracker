import { Switch as Base } from '@base-ui/react/switch'
import type { ReactNode } from 'react'

interface SwitchProps {
  label: ReactNode
  hint?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}

/** The whole row is the target. Ink when on: the accent is kept for what gets done. */
export function Switch({ label, hint, checked, onChange }: SwitchProps) {
  return (
    <label className="flex min-h-14 items-center justify-between gap-4 py-2">
      <span>
        <span className="block text-base">{label}</span>
        {hint && <span className="block text-sm text-ink-2">{hint}</span>}
      </span>
      <Base.Root
        checked={checked}
        onCheckedChange={onChange}
        className="group relative h-8 w-13 shrink-0 rounded-control bg-edge transition-colors data-checked:bg-ink"
      >
        <Base.Thumb className="absolute start-1 top-1 size-6 rounded-[12px] bg-bg transition-transform duration-200 ease-out data-checked:-translate-x-5" />
      </Base.Root>
    </label>
  )
}
