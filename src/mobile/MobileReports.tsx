import { useMemo, useState } from 'react'
import { Download, AlertTriangle, ChevronRight } from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { TrendChart } from '@/components/charts'
import { EmptyState, StatusTag } from '@/components/ui'
import { filterByRange, makeRange, type RangeKey } from '@/components/filters'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtMoney, fmtPct, safeDiv } from '@/utils/format'
import { detectAnomalies } from '@/engine/anomalies'
import { exportToCsv } from '@/utils/export'

type MetricTab = 'spend' | 'roi' | 'traffic' | 'cpa'

export default function MobileReports() {
  const state = useSimStore()
  const { dailyReports, campaigns, lastTick } = state
  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)

  const simDate = dateKey(lastTick)
  const [rangeKey, setRangeKey] = useState<RangeKey>('7d')
  const [metric, setMetric] = useState<MetricTab>('spend')

  const filtered = useMemo(() => filterByRange(dailyReports, makeRange(rangeKey, simDate), simDate), [dailyReports, rangeKey, simDate])

  const totals = useMemo(() => filtered.reduce((a, r) => ({
    spend: a.spend + r.spend,
    gmv: a.gmv + r.transactionAmount,
    impressions: a.impressions + r.impressions,
    clicks: a.clicks + r.clicks,
    payments: a.payments + (r.payments ?? r.orders),
  }), { spend: 0, gmv: 0, impressions: 0, clicks: 0, payments: 0 }), [filtered])

  const chartData = useMemo(() => filtered.map((r) => {
    const pay = r.payments ?? r.orders
    return {
      label: r.date.slice(5),
      消耗: Number(r.spend.toFixed(0)),
      成交: Number(r.transactionAmount.toFixed(0)),
      ROI: Number(safeDiv(r.transactionAmount, r.spend).toFixed(2)),
      点击: Math.round(r.clicks),
      CPA: Number(safeDiv(r.spend, pay).toFixed(1)),
    }
  }), [filtered])

  const series = {
    spend: [
      { key: '消耗', name: '消耗', color: '#f53f3f', type: 'area' as const },
      { key: '成交', name: '成交', color: '#00a870', type: 'area' as const },
    ],
    roi: [{ key: 'ROI', name: 'ROI', color: '#3370ff', type: 'line' as const }],
    traffic: [{ key: '点击', name: '点击量', color: '#ff7d00', type: 'bar' as const }],
    cpa: [{ key: 'CPA', name: 'CPA', color: '#f53f3f', type: 'line' as const }],
  }[metric]

  const ranked = useMemo(() => [...campaigns]
    .filter((c) => c.status !== 'deleted')
    .sort((a, b) => b.metrics.spend - a.metrics.spend)
    .slice(0, 8), [campaigns])

  const anomalies = useMemo(() => detectAnomalies(state), [state])

  const handleExport = () => {
    exportToCsv(
      `巨量本地推_移动报表_${simDate}.csv`,
      ['日期', '消耗', '成交', '曝光', '点击', '转化', 'ROI'],
      filtered.map((r) => [r.date, r.spend.toFixed(2), r.transactionAmount.toFixed(2), Math.round(r.impressions), Math.round(r.clicks), Math.round(r.payments ?? r.orders), safeDiv(r.transactionAmount, r.spend).toFixed(2)]),
    )
    showToast('已导出当前区间数据报表 CSV')
  }

  return (
    <div className="space-y-3">
      {/* Time Range Pills + Export */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {([['today', '今日'], ['7d', '近7天'], ['30d', '近30天']] as [RangeKey, string][]).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setRangeKey(k)}
              className={`h-8 px-3 rounded-full text-[12px] border ${rangeKey === k ? 'bg-brand-500 text-white border-brand-500 font-medium' : 'bg-white text-ink-600 border-line'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <button className="h-8 px-2.5 rounded-lg bg-white border border-line text-[12px] text-ink-700 flex items-center gap-1" onClick={handleExport}>
          <Download size={13} />导出
        </button>
      </div>

      {/* 4 Key KPIs */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-white rounded-xl border border-line p-3">
          <div className="text-[11px] text-ink-400">区间消耗</div>
          <div className="text-[18px] font-bold num text-[#f53f3f] mt-0.5">{fmtCompact(totals.spend)}</div>
          <div className="text-[11px] text-ink-400 mt-0.5 num">CTR {fmtPct(safeDiv(totals.clicks, totals.impressions))}</div>
        </div>
        <div className="bg-white rounded-xl border border-line p-3">
          <div className="text-[11px] text-ink-400">区间成交</div>
          <div className="text-[18px] font-bold num text-[#00a870] mt-0.5">{fmtCompact(totals.gmv)}</div>
          <div className="text-[11px] text-ink-400 mt-0.5 num">ROI {safeDiv(totals.gmv, totals.spend).toFixed(2)}</div>
        </div>
        <div className="bg-white rounded-xl border border-line p-3">
          <div className="text-[11px] text-ink-400">转化量</div>
          <div className="text-[18px] font-bold num text-ink-900 mt-0.5">{Math.round(totals.payments).toLocaleString('zh-CN')}</div>
          <div className="text-[11px] text-ink-400 mt-0.5 num">CPA ¥{safeDiv(totals.spend, totals.payments).toFixed(1)}</div>
        </div>
        <div className="bg-white rounded-xl border border-line p-3">
          <div className="text-[11px] text-ink-400">曝光 / 点击</div>
          <div className="text-[18px] font-bold num text-ink-900 mt-0.5">{fmtCompact(totals.impressions)}</div>
          <div className="text-[11px] text-ink-400 mt-0.5 num">点击 {fmtCompact(totals.clicks)}</div>
        </div>
      </div>

      {/* Chart Card */}
      <div className="bg-white rounded-xl border border-line p-3.5">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[14px] font-semibold text-ink-900">核心趋势</span>
          <div className="inline-flex bg-[#f2f3f5] rounded-lg p-0.5 text-[11px]">
            {([['spend', '耗/成'], ['roi', 'ROI'], ['traffic', '点击'], ['cpa', 'CPA']] as [MetricTab, string][]).map(([k, l]) => (
              <button key={k} onClick={() => setMetric(k)} className={`px-2 py-1 rounded-md ${metric === k ? 'bg-white text-brand-500 font-medium shadow-sm' : 'text-ink-500'}`}>{l}</button>
            ))}
          </div>
        </div>
        {chartData.length ? (
          <TrendChart data={chartData} series={series} height={200} />
        ) : (
          <EmptyState text="当前区间暂无报表数据" />
        )}
      </div>

      {/* Anomaly Summary */}
      {anomalies.length > 0 && (
        <div className="bg-white rounded-xl border border-line p-3.5">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#d46b08] mb-2">
            <AlertTriangle size={14} />异常数据提醒 ({anomalies.length})
          </div>
          <div className="space-y-2">
            {anomalies.slice(0, 3).map((a) => (
              <div key={a.id} onClick={() => a.campaignId && navigate('detail', a.campaignId)} className="p-2.5 rounded-lg bg-[#fff9f0] text-[12px]">
                <div className="font-medium text-ink-900">{a.title}</div>
                <div className="text-[11px] text-ink-500 mt-0.5">{a.detail}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Campaign Performance Ranking */}
      <div className="bg-white rounded-xl border border-line overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-line text-[14px] font-semibold text-ink-900">计划表现排行（点击看详情）</div>
        <div className="divide-y divide-line">
          {ranked.map((c, idx) => {
            const roi = safeDiv(c.metrics.transactionAmount, c.metrics.spend)
            return (
              <div key={c.id} onClick={() => navigate('detail', c.id)} className="px-3.5 py-3 flex items-center gap-2.5 active:bg-[#f7f8fa]">
                <span className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${idx < 3 ? 'bg-brand-50 text-brand-500' : 'bg-[#f2f3f5] text-ink-400'}`}>{idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-ink-900 truncate">{c.name}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <StatusTag status={c.status} />
                    <span className="text-[11px] text-ink-400 num">耗 {fmtMoney(c.metrics.spend, 0)}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`text-[13px] font-semibold num ${roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>ROI {roi.toFixed(2)}</div>
                  <div className="text-[11px] text-ink-400 num">成 {fmtCompact(c.metrics.transactionAmount)}</div>
                </div>
                <ChevronRight size={15} className="text-ink-300 shrink-0" />
              </div>
            )
          })}
          {!ranked.length && <EmptyState text="暂无计划排行数据" />}
        </div>
      </div>
    </div>
  )
}
