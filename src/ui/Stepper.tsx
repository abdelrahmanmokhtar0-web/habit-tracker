import { Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from './Button.tsx'

interface StepperProps {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  children: ReactNode
}

/** A small number changed one step at a time. `children` is how the value reads. */
export function Stepper({ label, value, min, max, onChange, children }: StepperProps) {
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-control bg-fill">
      <IconButton label="أقل" disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus size={20} />
      </IconButton>
      <output className="min-w-24 text-center text-base font-medium">{children}</output>
      <IconButton label="أكتر" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus size={20} />
      </IconButton>
    </div>
  )
}
