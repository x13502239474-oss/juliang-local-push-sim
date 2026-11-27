import { useMemo, useState } from 'react'
import {
  ChevronDown, ChevronUp, AlertTriangle, Plus, Sparkles, ArrowRight, Gauge,
} from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { TrendChart } from '@/components/charts'
import { EmptyState, StatusTag } from '@/components/ui'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtInt, fmtMoney, fmtPct, safeDiv } from '@/utils/format'
import { detectAnomalies } from '@/engine/anomalies'

export default function MobileHome() {
  const state = useSimStore()
  const { account, campaigns, dailyReports, hourlySnapshots, lastTick, loadSamplePortfolio } = state
  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)

  const [moreOpen, setMoreOpen] = useState(false)
  const [chartTab, setChartTab] = useState<'spend' | 'roi'>('spend')

  const simDate = dateKey(lastTick)
  const todayReport = dailyReports.find((r) => r.date === simDate)
  const visibleCampaigns = useMemo(() => campaigns.filter((c) => c.status !== 'deleted'), [campaigns])
  const activeCount = visibleCampaigns.filter((c) => c.status === 'active').length
  const dailyBudgetTotal = visibleCampaigns
    .filter((c) => c.status === 'active' || c.status === 'budget_exhausted')
    .reduce((s, c) => s + c.dailyBudget, 0)

  const todaySpend = todayReport?.spend ?? 0
  const todayGmv = todayReport?.transactionAmount ?? 0
  const todayRoi = safeDiv(todayGmv, todaySpend)
  const budgetRate = safeDiv(todaySpend, dailyBudgetTotal)

  const todayCtr = safeDiv(todayReport?.clicks ?? 0, todayReport?.impressions ?? 0)
  const todayCpc = safeDiv(todaySpend, todayReport?.clicks ?? 0)
  const todayPay = todayReport?.payments ?? todayReport?.orders ?? 0
  const todayCpa = safeDiv(todaySpend, todayPay)

  const anomalies = useMemo(() => detectAnomalies(state), [state])

  const trendData = useMemo(() => {
    const todayHours = (hourlySnapshots ?? []).filter((h) => h.date === simDate)
    if (todayHours.length >= 2) {
      return todayHours.map((h) => ({
        label: `${h.hour}时`,
        消耗: Number(h.spend.toFixed(0)),
        成交: Number(h.transactionAmount.toFixed(0)),
        ROI: Number(safeDiv(h.transactionAmount, h.spend).toFixed(2)),
      }))
    }
    return dailyReports.slice(-7).map((r) => ({
      label: r.date.slice(5),
      消耗: Number(r.spend.toFixed(0)),
      成交: Number(r.transactionAmount.toFixed(0)),
      ROI: Number(safeDiv(r.transactionAmount, r.spend).toFixed(2)),
    }))
  }, [hourlySnapshots, dailyReports, simDate])

  return (
    <div className="space-y-3">
      {/* Hero Summary Card */}
      <div className="rounded-2xl bg-[#161b26] text-white p-4 shadow-panel">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#9aa4b2]">今日广告消耗</div>
            <div className="text-[26px] font-bold num leading-tight mt-0.5">{fmtMoney(todaySpend, 2)}</div>
          </div>
          <button
            onClick={() => navigate('create')}
            className="h-9 px-3.5 rounded-full bg-brand-500 text-white text-[12px] font-medium flex items-center gap-1 active:bg-brand-600"
          >
            <Plus size={14} />新建计划
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4 pt-3.5 border-t border-white/10">
          <div>
            <div className="text-[10px] text-[#9aa4b2]">今日成交</div>
            <div className="text-[15px] font-semibold num text-[#38d39f] mt-0.5">{fmtCompact(todayGmv)}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#9aa4b2]">今日 ROI</div>
            <div className={`text-[15px] font-semibold num mt-0.5 ${todayRoi >= 3.2 ? 'text-[#38d39f]' : 'text-[#ffb400]'}`}>{todayRoi.toFixed(2)}</div>
          </div>
          <div onClick={() => navigate('finance')} className="cursor-pointer">
            <div className="text-[10px] text-[#9aa4b2]">可用余额</div>
            <div className="text-[15px] font-semibold num text-white mt-0.5">{fmtCompact(account.balance)}</div>
          </div>
        </div>
      </div>

      {/* Onboarding Quick Load */}
      {visibleCampaigns.length === 0 && (
        <div className="rounded-xl border border-[#b8d0ff] bg-[#f2f7ff] p-3.5 space-y-2.5">
          <div className="text-[13px] font-medium text-ink-900">初始资金 ¥100,000,000 已就绪</div>
          <p className="text-[12px] text-ink-500 leading-5">一键加载 5 个差异化示例计划体验实时数据，或新建自定义投放计划。</p>
          <div className="flex gap-2">
            <button
              className="btn-primary flex-1 h-9 rounded-lg text-[13px]"
              onClick={() => { loadSamplePortfolio(); showToast('已加载示例投放组合') }}
            >
              <Sparkles size={14} />加载示例组合
            </button>
            <button className="btn-default h-9 rounded-lg px-3.5 text-[13px]" onClick={() => navigate('create')}>新建</button>
          </div>
        </div>
      )}

      {/* Running Plans & Budget Usage */}
      <div className="bg-white rounded-xl border border-line p-3.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="flex items-center gap-1.5 font-medium text-ink-900">
            <Gauge size={14} className="text-brand-500" />今日预算使用率
          </span>
          <span className="num font-semibold text-ink-900">{(budgetRate * 100).toFixed(1)}%</span>
        </div>
        <div className="h-2 rounded-full bg-[#f2f3f5] overflow-hidden mt-2">
          <div
            className={`h-full rounded-full ${budgetRate >= 0.85 ? 'bg-[#f53f3f]' : 'bg-brand-500'}`}
            style={{ width: `${Math.min(100, budgetRate * 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-ink-400 mt-2">
          <span>在投计划 <strong className="num text-[#00a870]">{activeCount}</strong> / {visibleCampaigns.length} 个</span>
          <button className="text-brand-500 flex items-center gap-0.5" onClick={() => setMoreOpen(!moreOpen)}>
            {moreOpen ? '收起更多指标' : '展开更多指标'}
            {moreOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        {/* Collapsible Secondary Metrics */}
        {moreOpen && (
          <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-line">
            <div className="bg-[#f7f8fa] rounded-lg p-2.5">
              <div className="text-[10px] text-ink-400">今日曝光</div>
              <div className="text-[13px] font-semibold num text-ink-900 mt-0.5">{fmtCompact(todayReport?.impressions ?? 0)}</div>
            </div>
            <div className="bg-[#f7f8fa] rounded-lg p-2.5">
              <div className="text-[10px] text-ink-400">点击率 CTR</div>
              <div className="text-[13px] font-semibold num text-ink-900 mt-0.5">{fmtPct(todayCtr)}</div>
            </div>
            <div className="bg-[#f7f8fa] rounded-lg p-2.5">
              <div className="text-[10px] text-ink-400">平均 CPC</div>
              <div className="text-[13px] font-semibold num text-ink-900 mt-0.5">¥{todayCpc.toFixed(2)}</div>
            </div>
            <div className="bg-[#f7f8fa] rounded-lg p-2.5">
              <div className="text-[10px] text-ink-400">今日转化</div>
              <div className="text-[13px] font-semibold num text-ink-900 mt-0.5">{fmtInt(todayPay)}</div>
            </div>
            <div className="bg-[#f7f8fa] rounded-lg p-2.5">
              <div className="text-[10px] text-ink-400">转化成本 CPA</div>
              <div className="text-[13px] font-semibold num text-ink-900 mt-0.5">¥{todayCpa.toFixed(1)}</div>
            </div>
            <div className="bg-[#f7f8fa] rounded-lg p-2.5">
              <div className="text-[10px] text-ink-400">累计总消耗</div>
              <div className="text-[13px] font-semibold num text-[#f53f3f] mt-0.5">{fmtCompact(account.totalAdSpend)}</div>
            </div>
          </div>
        )}
      </div>

      {/* Anomaly Alerts */}
      {anomalies.length > 0 && (
        <div className="bg-white rounded-xl border border-line overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-line bg-[#fff9f0]">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#d46b08]">
              <AlertTriangle size={14} />投放异常提醒 ({anomalies.length})
            </span>
            <button className="text-[11px] text-brand-500" onClick={() => navigate('optimization')}>去优化</button>
          </div>
          <div className="divide-y divide-line">
            {anomalies.slice(0, 3).map((a) => (
              <div
                key={a.id}
                onClick={() => a.campaignId ? navigate('detail', a.campaignId) : navigate('finance')}
                className="px-3.5 py-2.5 flex items-center justify-between gap-2 active:bg-[#f7f8fa]"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-ink-900 truncate">{a.title}</div>
                  <div className="text-[11px] text-ink-500 truncate mt-0.5">{a.campaignName ?? a.detail}</div>
                </div>
                {a.metricLabel && <span className="tag bg-[#fff1f0] text-[#f53f3f] shrink-0 num">{a.metricLabel}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Touch Trend Chart */}
      <div className="bg-white rounded-xl border border-line p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[14px] font-semibold text-ink-900">实时趋势</span>
          <div className="inline-flex bg-[#f2f3f5] rounded-lg p-0.5 text-[11px]">
            <button onClick={() => setChartTab('spend')} className={`px-2.5 py-1 rounded-md ${chartTab === 'spend' ? 'bg-white text-brand-500 font-medium shadow-sm' : 'text-ink-500'}`}>消耗/成交</button>
            <button onClick={() => setChartTab('roi')} className={`px-2.5 py-1 rounded-md ${chartTab === 'roi' ? 'bg-white text-brand-500 font-medium shadow-sm' : 'text-ink-500'}`}>ROI</button>
          </div>
        </div>
        {trendData.length ? (
          <TrendChart
            data={trendData}
            series={
              chartTab === 'spend'
                ? [
                    { key: '消耗', name: '消耗', color: '#f53f3f', type: 'area' },
                    { key: '成交', name: '成交', color: '#00a870', type: 'area' },
                  ]
                : [{ key: 'ROI', name: 'ROI', color: '#3370ff', type: 'line' }]
            }
            height={190}
          />
        ) : (
          <EmptyState text="暂无趋势数据" sub="点击右上角「开始」启动投放模拟" />
        )}
      </div>

      {/* Top Campaigns Mini Cards */}
      {visibleCampaigns.length > 0 && (
        <div className="bg-white rounded-xl border border-line overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-line">
            <span className="text-[14px] font-semibold text-ink-900">重点计划表现</span>
            <button className="text-[12px] text-brand-500 flex items-center gap-0.5" onClick={() => navigate('campaigns')}>
              全部 <ArrowRight size={12} />
            </button>
          </div>
          <div className="divide-y divide-line">
            {visibleCampaigns.slice(0, 4).map((c) => {
              const roi = safeDiv(c.metrics.transactionAmount, c.metrics.spend)
              return (
                <div
                  key={c.id}
                  onClick={() => navigate('detail', c.id)}
                  className="px-3.5 py-3 flex items-center justify-between gap-2 active:bg-[#f7f8fa]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-medium text-ink-900 truncate">{c.name}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <StatusTag status={c.status} />
                      <span className="text-[11px] text-ink-400 num">耗 {fmtCompact(c.metrics.spend)}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-[14px] font-semibold num ${roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>ROI {roi.toFixed(2)}</div>
                    <div className="text-[11px] text-ink-400 num">成交 {fmtCompact(c.metrics.transactionAmount)}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
