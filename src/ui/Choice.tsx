import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import * as m from 'motion/react-m'
import type { ReactNode } from 'react'
import { glide } from '../lib/motion.ts'

export interface Option<T extends string> {
  value: T
  label: ReactNode
}

interface ChoiceProps<T extends string> {
  label: string
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
}

/** One of two or three short options, side by side. */
export function Segmented<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  const index = options.findIndex((option) => option.value === value)
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      className="relative grid auto-cols-fr grid-flow-col rounded-control bg-fill p-1"
    >
      <m.span
        aria-hidden
        initial={false}
        // The first option sits on the right, so moving on means moving left.
        animate={{ x: `${index * -100}%` }}
        transition={glide}
        style={{ width: `calc((100% - 8px) / ${options.length})` }}
        className="absolute inset-y-1 start-1 rounded-[12px] bg-ink"
      />
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          nativeButton
          render={<button type="button" />}
          className="relative min-h-11 px-2 text-base font-medium text-ink-2 transition-colors data-checked:text-on-ink"
        >
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}

/** Any number of options, in a row that scrolls sideways when it has to. */
export function Chips<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      className="chips flex gap-2 overflow-x-auto px-5 py-2"
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          nativeButton
          render={<button type="button" />}
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-control bg-fill px-4 text-base font-medium whitespace-nowrap text-ink-2 transition-colors data-checked:bg-ink data-checked:text-on-ink"
        >
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
