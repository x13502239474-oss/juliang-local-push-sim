import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { shiftDate } from '@/utils/date'

export type RangeKey = 'today' | 'yesterday' | '7d' | '30d' | 'custom'

export interface RangeState {
  key: RangeKey
  start: string
  end: string
}

export const RANGE_OPTIONS: { label: string; value: RangeKey }[] = [
  { label: '今日', value: 'today' },
  { label: '昨日', value: 'yesterday' },
  { label: '近 7 天', value: '7d' },
  { label: '近 30 天', value: '30d' },
  { label: '自定义', value: 'custom' },
]

export function makeRange(key: RangeKey = 'today', simDate: string): RangeState {
  return {
    key,
    start: key === '7d' ? shiftDate(simDate, -6) : key === '30d' ? shiftDate(simDate, -29) : simDate,
    end: simDate,
  }
}

export function DateRangeFilter({
  value, onChange, simDate,
}: {
  value: RangeState
  onChange: (v: RangeState) => void
  simDate: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex rounded border border-line overflow-hidden">
        {RANGE_OPTIONS.map((o) => (
          <button
            key={o.value}
            onClick={() => {
              if (o.value === 'custom') { setOpen(true); onChange({ ...value, key: 'custom' }); return }
              setOpen(false)
              onChange(makeRange(o.value, simDate))
            }}
            className={`h-7 px-3 text-[12px] border-r last:border-r-0 border-line ${value.key === o.value ? 'bg-brand-50 text-brand-500 font-medium' : 'bg-white text-ink-500 hover:bg-[#f7f8fa]'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {open && (
        <div className="flex items-center gap-1.5 text-[12px] text-ink-500">
          <CalendarDays size={14} />
          <input type="date" className="field w-[128px] h-7" value={value.start} onChange={(e) => onChange({ ...value, start: e.target.value })} />
          <span>至</span>
          <input type="date" className="field w-[128px] h-7" value={value.end} onChange={(e) => onChange({ ...value, end: e.target.value })} />
        </div>
      )}
    </div>
  )
}

export function filterByRange<T extends { date: string }>(rows: T[], state: RangeState, simDate: string): T[] {
  let start = simDate, end = simDate
  if (state.key === 'yesterday') { start = shiftDate(simDate, -1); end = start }
  else if (state.key === '7d') start = shiftDate(simDate, -6)
  else if (state.key === '30d') start = shiftDate(simDate, -29)
  else if (state.key === 'custom') { start = state.start; end = state.end }
  return rows.filter((r) => r.date >= start && r.date <= end)
}
