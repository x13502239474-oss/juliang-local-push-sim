export const HOUR_MS = 3_600_000
export const DAY_MS = 24 * HOUR_MS
export const SIM_START = new Date('2026-11-27T00:00:00+08:00').getTime()

export function dateKey(ts: number): string {
  const d = new Date(ts)
  const p = (v: number) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function hourOf(ts: number): number {
  return new Date(ts).getHours()
}

export function dayOfWeek(ts: number): number {
  return new Date(ts).getDay()
}

export function monthOf(ts: number): number {
  return new Date(ts).getMonth() + 1
}

export function shiftDate(base: string, days: number): string {
  const d = new Date(`${base}T00:00:00+08:00`)
  d.setDate(d.getDate() + days)
  return dateKey(d.getTime())
}

export function todayKey(): string {
  return dateKey(Date.now())
}
