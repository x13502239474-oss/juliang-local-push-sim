import React from 'react'
import {
  ResponsiveContainer, LineChart, BarChart, AreaChart, PieChart,
  Line, Bar, Area, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts'
import { fmtCompact } from '@/utils/format'

export interface SeriesDef {
  key: string
  name: string
  color: string
  type?: 'line' | 'area' | 'bar'
  yAxis?: 'left' | 'right'
}

const axisStyle = { fontSize: 11, fill: '#8f959e' }
const tooltipStyle = {
  contentStyle: { fontSize: 12, borderRadius: 6, border: '1px solid #e5e6eb', boxShadow: '0 4px 16px rgba(31,35,41,.1)' },
  itemStyle: { fontSize: 12 },
  labelStyle: { fontSize: 12, color: '#373c43', marginBottom: 4 },
}

export function TrendChart({
  data, series, height = 260, xKey = 'label',
}: {
  data: Record<string, unknown>[]
  series: SeriesDef[]
  height?: number
  xKey?: string
}) {
  const dual = series.some((s) => s.yAxis === 'right')
  const common = (
    <>
      <CartesianGrid stroke="#eef0f2" vertical={false} />
      <XAxis dataKey={xKey} tick={axisStyle} axisLine={{ stroke: '#e5e6eb' }} tickLine={false} minTickGap={24} />
      <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={62} tickFormatter={(v: number) => fmtCompact(v)} />
      {dual && <YAxis yAxisId="right" orientation="right" tick={axisStyle} axisLine={false} tickLine={false} width={48} tickFormatter={(v: number) => fmtCompact(v)} />}
      <Tooltip {...tooltipStyle} />
      {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />}
    </>
  )

  const useArea = series.some((s) => s.type === 'area')
  const useBar = series.some((s) => s.type === 'bar')
  const Chart = useArea ? AreaChart : useBar ? BarChart : LineChart

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <Chart data={data} margin={{ top: 8, right: dual ? 8 : 16, bottom: 4, left: 0 }}>
          {common}
          {series.map((s) => {
            const props = {
              type: (s.type === 'bar' ? undefined : 'monotone') as 'monotone' | undefined,
              dataKey: s.key,
              name: s.name,
              stroke: s.color,
              fill: s.color,
              yAxisId: dual ? (s.yAxis ?? 'left') : undefined,
            }
            if (s.type === 'bar') return <Bar key={s.key} {...props} radius={[2, 2, 0, 0]} barSize={18} opacity={0.85} />
            if (s.type === 'area' || useArea) return <Area key={s.key} {...props} fillOpacity={0.12} strokeWidth={2} />
            return <Line key={s.key} {...props} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
          })}
        </Chart>
      </ResponsiveContainer>
    </div>
  )
}

export function CompareBar({
  data, nameKey = 'name', valueKey = 'value', height = 260, color = '#3370ff',
}: {
  data: Record<string, unknown>[]
  nameKey?: string
  valueKey?: string
  height?: number
  color?: string
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="#eef0f2" vertical={false} />
          <XAxis dataKey={nameKey} tick={axisStyle} axisLine={{ stroke: '#e5e6eb' }} tickLine={false} interval={0} />
          <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={62} tickFormatter={(v: number) => fmtCompact(v)} />
          <Tooltip {...tooltipStyle} />
          <Bar dataKey={valueKey} fill={color} radius={[3, 3, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

const PIE_COLORS = ['#3370ff', '#00b42a', '#ff7d00', '#f53f3f', '#722ed1', '#14c9c9', '#eb5100', '#8d4bcc']

export function DistributionPie({
  data, height = 240, nameKey = 'name', valueKey = 'value',
}: {
  data: Record<string, unknown>[]
  height?: number
  nameKey?: string
  valueKey?: string
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data} dataKey={valueKey} nameKey={nameKey} cx="50%" cy="50%"
            innerRadius={52} outerRadius={78} paddingAngle={2}
            label={(p: { name?: string; percent?: number }) => `${p.name} ${((p.percent ?? 0) * 100).toFixed(0)}%`}
            labelLine={{ stroke: '#c9cdd4' }}
          >
            {data.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
          </Pie>
          <Tooltip {...tooltipStyle} formatter={(v: number) => v.toLocaleString('zh-CN')} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Funnel({
  steps,
}: {
  steps: { label: string; value: number; color?: string }[]
}) {
  const max = steps[0]?.value || 1
  return (
    <div className="space-y-1.5">
      {steps.map((s, i) => {
        const ratio = s.value / max
        const prev = i === 0 ? s.value : steps[i - 1].value
        const stepRate = prev === 0 ? 0 : s.value / prev
        return (
          <div key={s.label}>
            <div className="flex items-center justify-between text-[12px] mb-1">
              <span className="text-ink-700">{s.label}</span>
              <span className="num text-ink-900 font-medium">
                {Math.round(s.value).toLocaleString('zh-CN')}
                {i > 0 && <span className="ml-2 text-[11px] text-ink-400">环节转化 {(stepRate * 100).toFixed(1)}%</span>}
              </span>
            </div>
            <div className="h-6 bg-[#f2f3f5] rounded-sm overflow-hidden">
              <div
                className="h-full rounded-sm transition-all"
                style={{ width: `${Math.max(0.6, ratio * 100)}%`, background: s.color ?? PIE_COLORS[i % PIE_COLORS.length] }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export { PIE_COLORS }
