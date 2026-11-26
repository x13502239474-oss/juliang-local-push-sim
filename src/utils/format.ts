export const fmtInt = (n: number): string => Math.round(n).toLocaleString('zh-CN')

export function fmtMoney(n: number, digits = 2): string {
  const sign = n < 0 ? '-' : ''
  return `${sign}¥${Math.abs(n).toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

export function fmtCompact(n: number): string {
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(2)}亿`
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(abs >= 1e6 ? 0 : 1)}万`
  if (abs >= 1000) return `${sign}${abs.toFixed(0)}`
  return `${sign}${abs.toFixed(abs < 10 ? 2 : 0)}`
}

export function fmtWan(n: number, digits = 2): string {
  return `${(n / 1e4).toFixed(digits)}万`
}

export const fmtPct = (n: number, digits = 2): string => `${(n * 100).toFixed(digits)}%`
export const fmtNum = (n: number, digits = 2): string => n.toFixed(digits)

export function fmtTime(ts: number, withDate = true): string {
  const d = new Date(ts)
  const p = (v: number) => String(v).padStart(2, '0')
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`
  return withDate ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${hm}` : hm
}

export function fmtDate(ts: number): string {
  const d = new Date(ts)
  const p = (v: number) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const safeDiv = (a: number, b: number): number => (b === 0 ? 0 : a / b)
