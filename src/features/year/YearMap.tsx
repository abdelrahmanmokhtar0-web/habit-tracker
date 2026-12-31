import { cloneElement, memo, useMemo, type MouseEvent, type SVGProps } from 'react'
import { ActivityCalendar, type Activity, type BlockElement } from 'react-activity-calendar'
import { addDays, addMonths, daysBetween, eachDay, makeDay, WEEK_START, weekdayOf, type DayKey } from '../../domain/day.ts'
import type { Cell } from '../../domain/progress.ts'
import { MONTHS } from '../../lib/format.ts'
import { useWidth } from '../../lib/useWidth.ts'

const GAP = 3

/** How many days of the week come before this one. */
const offsetOf = (day: DayKey) => (weekdayOf(day) - WEEK_START + 7) % 7

interface YearMapProps {
  year: number
  /** What to draw on every day of the year, from 1 January on. */
  cells: readonly Cell[]
  today: DayKey
  onPick: (day: DayKey) => void
}

/** The whole year at once: a square a day, a column a week from Saturday down, right to left. */
export function YearMap({ year, cells, today, onPick }: YearMapProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const start = makeDay(year, 1, 1)
  // Three rows of four months, each 18 or 19 weeks long.
  const bands = [0, 4, 8].map((month) => {
    const from = addMonths(start, month)
    const to = addDays(addMonths(from, 4), -1)
    return { from, to, weeks: Math.ceil((offsetOf(from) + daysBetween(from, to) + 1) / 7) }
  })
  // The longest row fills the screen. Whole half-pixels stay sharp on a 2x screen.
  const pitch = Math.floor(((width + GAP) / Math.max(...bands.map((band) => band.weeks))) * 2) / 2

  return (
    <div ref={ref} className="grid gap-4">
      {width > 0 &&
        bands.map(({ from, to }) => {
          const first = daysBetween(start, from)
          return (
            <Band
              key={from}
              from={from}
              to={to}
              cells={cells.slice(first, first + daysBetween(from, to) + 1).join()}
              today={from <= today && today <= to ? today : null}
              pitch={pitch}
              onPick={onPick}
            />
          )
        })}
    </div>
  )
}

interface BandProps {
  from: DayKey
  to: DayKey
  /** Joined into one string, so a band is only redrawn when one of its days changed. */
  cells: string
  today: DayKey | null
  pitch: number
  onPick: (day: DayKey) => void
}

const Band = memo(function Band({ from, to, cells, today, pitch, onPick }: BandProps) {
  const size = pitch - GAP
  const offset = offsetOf(from)
  const days = useMemo(() => eachDay(from, to), [from, to])
  const data = useMemo(() => days.map((date): Activity => ({ date, count: 0, level: 0 })), [days])
  const looks = useMemo(() => {
    const list = cells.split(',')
    return new Map(days.map((day, i) => [day, list[i]!]))
  }, [cells, days])

  const pick = (event: MouseEvent<HTMLDivElement>) => {
    // The squares are smaller than a fingertip, so the gaps belong to the nearest one too.
    const box = event.currentTarget.getBoundingClientRect()
    const column = Math.floor((box.right - event.clientX + GAP / 2) / pitch)
    const row = Math.min(6, Math.max(0, Math.floor((event.clientY - box.top + GAP / 2) / pitch)))
    const index = Math.min(days.length - 1, Math.max(0, column * 7 + row - offset))
    onPick(days[index]!)
  }

  return (
    <div>
      <div aria-hidden className="relative h-5 text-xs text-ink-3">
        {[0, 1, 2, 3].map((i) => {
          const first = addMonths(from, i)
          const column = Math.floor((daysBetween(from, first) + offset) / 7)
          return (
            <span key={i} className="absolute top-0" style={{ insetInlineStart: column * pitch }}>
              {MONTHS[Number(first.slice(5, 7)) - 1]}
            </span>
          )
        })}
      </div>
      {/* The calendar only knows left to right. The squares look the same mirrored. */}
      <div className="year-band w-max -scale-x-100" onClick={pick}>
        <ActivityCalendar
          data={data}
          blockSize={size}
          blockMargin={GAP}
          blockRadius={4}
          fontSize={0}
          weekStart={WEEK_START}
          colorScheme="light"
          showColorLegend={false}
          showMonthLabels={false}
          showTotalCount={false}
          renderBlock={(block, { date }) => <Square block={block} look={looks.get(date)!} size={size} isToday={date === today} />}
        />
      </div>
    </div>
  )
})

interface SquareProps {
  block: BlockElement
  look: string
  size: number
  isToday: boolean
}

function Square({ block, look, size, isToday }: SquareProps) {
  const y = Number(block.props.y)
  const middle = { cx: size / 2, cy: y + size / 2 }
  const inset = (by: number): SVGProps<SVGRectElement> => ({
    x: by,
    y: y + by,
    width: size - by * 2,
    height: size - by * 2,
  })

  const draw = () => {
    switch (look) {
      case 'untracked':
        return <circle {...middle} r={1.5} fill="var(--edge)" opacity={0.6} />
      case 'future':
        return cloneElement(block, { ...inset(0.5), rx: 3.5, ry: 3.5, style: { fill: 'none', stroke: 'var(--line)' } })
      case 'slip':
        return (
          <>
            {cloneElement(block, {
              ...inset(0.75),
              rx: 3.25,
              ry: 3.25,
              style: { fill: 'none', stroke: 'var(--ink-3)', strokeWidth: 1.5 },
            })}
            <circle {...middle} r={2} fill="var(--ink-3)" />
          </>
        )
      default:
        return cloneElement(block, { style: { fill: `var(--level-${look})`, stroke: 'none' } })
    }
  }

  return (
    <>
      {draw()}
      {isToday && <rect {...inset(-1.5)} rx={5.5} fill="none" stroke="var(--ink)" strokeWidth={2} />}
    </>
  )
}
