import { useMemo, useState } from 'react'
import {
  ArrowUpRight, AlertTriangle, Sparkles, Plus, Play, Gauge,
} from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { Panel, EmptyState, StatusTag, Segmented } from '@/components/ui'
import { TrendChart } from '@/components/charts'
import { DateRangeFilter, filterByRange } from '@/components/filters'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtInt, fmtMoney, fmtPct, fmtTime, safeDiv } from '@/utils/format'
import { getMerchant } from '@/data/merchants'
import { activeEvents as activeEventsOf, eventSummary } from '@/engine/events'
import { detectAnomalies } from '@/engine/anomalies'

type TrendTab = 'spend_gmv' | 'traffic' | 'conversion' | 'roi'

function MetricCell({
  label, value, sub, tone = 'text-ink-900',
}: {
  label: string
  value: string
  sub?: string
  tone?: string
}) {
  return (
    <div className="bg-white border border-line rounded-md px-3.5 py-3 hover:border-[#c9cdd4] transition-colors">
      <div className="text-[11px] text-ink-500">{label}</div>
      <div className={`text-[19px] font-semibold num mt-1 leading-6 ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-ink-400 mt-1 num truncate">{sub}</div>}
    </div>
  )
}

export default function Dashboard() {
  const state = useSimStore()
  const { account, campaigns, dailyReports, hourlySnapshots, logs, events, lastTick, paused, setPaused, loadSamplePortfolio, activeAccountId } = state
  const navigate = useUiStore((s) => s.navigate)
  const range = useUiStore((s) => s.globalRange)
  const setRange = useUiStore((s) => s.setGlobalRange)
  const showToast = useUiStore((s) => s.showToast)

  const [trendTab, setTrendTab] = useState<TrendTab>('spend_gmv')
  const simDate = dateKey(lastTick)

  const scopedCampaigns = useMemo(
    () => campaigns.filter((c) => c.status !== 'deleted' && (activeAccountId === 'all' || (c.accountId ?? 'acc-main') === activeAccountId)),
    [campaigns, activeAccountId],
  )

  const filteredReports = useMemo(() => filterByRange(dailyReports, range, simDate), [dailyReports, range, simDate])
  const todayReport = dailyReports.find((r) => r.date === simDate)

  // 区间聚合指标
  const rangeTotals = useMemo(() => filteredReports.reduce((acc, r) => ({
    spend: acc.spend + r.spend,
    gmv: acc.gmv + r.transactionAmount,
    impressions: acc.impressions + r.impressions,
    clicks: acc.clicks + r.clicks,
    payments: acc.payments + (r.payments ?? r.orders),
  }), { spend: 0, gmv: 0, impressions: 0, clicks: 0, payments: 0 }), [filteredReports])

  const ctr = safeDiv(rangeTotals.clicks, rangeTotals.impressions)
  const cpc = safeDiv(rangeTotals.spend, rangeTotals.clicks)
  const cpa = safeDiv(rangeTotals.spend, rangeTotals.payments)
  const roi = safeDiv(rangeTotals.gmv, rangeTotals.spend)

  const activeCampaigns = scopedCampaigns.filter((c) => c.status === 'active')
  const totalDailyBudget = scopedCampaigns
    .filter((c) => c.status === 'active' || c.status === 'budget_exhausted')
    .reduce((s, c) => s + c.dailyBudget, 0)
  const budgetUsage = safeDiv(todayReport?.spend ?? 0, totalDailyBudget)

  // 趋势图：选择「今日」时优先展示小时级实时曲线，其他区间展示按日曲线
  const trendData = useMemo(() => {
    if (range.key === 'today') {
      const todayHours = (hourlySnapshots ?? []).filter((h) => h.date === simDate)
      if (todayHours.length >= 2) {
        return todayHours.map((h) => ({
          label: `${String(h.hour).padStart(2, '0')}:00`,
          广告消耗: Number(h.spend.toFixed(2)),
          成交金额: Number(h.transactionAmount.toFixed(2)),
          曝光量: Math.round(h.impressions),
          点击量: Math.round(h.clicks),
          转化量: Math.round(h.payments),
          CPA: Number(safeDiv(h.spend, h.payments).toFixed(2)),
          ROI: Number(safeDiv(h.transactionAmount, h.spend).toFixed(2)),
        }))
      }
    }
    return filteredReports.map((r) => {
      const pay = r.payments ?? r.orders
      return {
        label: r.date.slice(5),
        广告消耗: Number(r.spend.toFixed(2)),
        成交金额: Number(r.transactionAmount.toFixed(2)),
        曝光量: Math.round(r.impressions),
        点击量: Math.round(r.clicks),
        转化量: Math.round(pay),
        CPA: Number(safeDiv(r.spend, pay).toFixed(2)),
        ROI: Number(safeDiv(r.transactionAmount, r.spend).toFixed(2)),
      }
    })
  }, [range.key, hourlySnapshots, simDate, filteredReports])

  const trendSeries = {
    spend_gmv: [
      { key: '广告消耗', name: '广告消耗', color: '#f53f3f', type: 'area' as const },
      { key: '成交金额', name: '成交金额', color: '#00a870', type: 'area' as const },
    ],
    traffic: [
      { key: '曝光量', name: '曝光量', color: '#3370ff', type: 'area' as const },
      { key: '点击量', name: '点击量', color: '#ff7d00', type: 'line' as const, yAxis: 'right' as const },
    ],
    conversion: [
      { key: '转化量', name: '转化量', color: '#00b42a', type: 'bar' as const },
      { key: 'CPA', name: '转化成本 CPA', color: '#f53f3f', type: 'line' as const, yAxis: 'right' as const },
    ],
    roi: [
      { key: 'ROI', name: '投入产出比 ROI', color: '#3370ff', type: 'line' as const },
    ],
  }[trendTab]

  const anomalies = useMemo(() => detectAnomalies(state), [state])
  const activeEvents = activeEventsOf(events, lastTick)

  const ranked = useMemo(() => [...scopedCampaigns]
    .sort((a, b) => b.metrics.transactionAmount - a.metrics.transactionAmount)
    .slice(0, 8), [scopedCampaigns])

  return (
    <div className="space-y-3">
      {/* Header & Global Date Filter */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[18px] font-semibold text-ink-900">投放总览工作台</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">
            实时经营监控 · 模拟时间 <span className="num">{fmtTime(lastTick)}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DateRangeFilter value={range} onChange={setRange} simDate={simDate} />
          <button className="btn-primary h-7 text-[12px]" onClick={() => navigate('create')}>
            <Plus size={14} />新建计划
          </button>
        </div>
      </div>

      {/* Onboarding Banner when no campaigns */}
      {scopedCampaigns.length === 0 && (
        <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-md border border-[#b8d0ff] bg-[#f2f7ff] flex-wrap">
          <div className="text-[13px] text-ink-700 leading-5">
            账户已就绪，初始可用资金 <span className="font-semibold num text-brand-600">¥100,000,000.00</span>。
            你可以新建自定义投放计划，或一键加载 5 个差异化示例计划快速体验真实投放数据与异常诊断。
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              className="btn-primary"
              onClick={() => { loadSamplePortfolio(); showToast('已加载 5 个差异化示例计划并预演 18 小时数据') }}
            >
              <Sparkles size={14} />加载示例投放组合
            </button>
            <button className="btn-default" onClick={() => navigate('create')}>自定义创建</button>
            {paused && (
              <button className="btn-default" onClick={() => setPaused(false)}>
                <Play size={13} />启动引擎
              </button>
            )}
          </div>
        </div>
      )}

      {/* 14-Metric Core KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
        <MetricCell label="账户总余额" value={fmtCompact(account.balance)} sub={`冻结 ${fmtCompact(account.frozenBalance)}`} tone="text-brand-600" />
        <MetricCell label="今日广告消耗" value={fmtCompact(todayReport?.spend ?? 0)} sub={`累计 ${fmtCompact(account.totalAdSpend)}`} tone="text-[#f53f3f]" />
        <MetricCell label="今日成交金额" value={fmtCompact(todayReport?.transactionAmount ?? 0)} sub={`累计 ${fmtCompact(account.totalTransactionAmount)}`} tone="text-[#00a870]" />
        <MetricCell label="区间 ROI" value={roi.toFixed(2)} sub="盈亏平衡约 3.20" tone={roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'} />
        <MetricCell label="广告曝光量" value={fmtCompact(rangeTotals.impressions)} sub={`点击量 ${fmtCompact(rangeTotals.clicks)}`} />
        <MetricCell label="点击率 CTR" value={fmtPct(ctr)} sub={`平均点击成本 ¥${cpc.toFixed(2)}`} />
        <MetricCell label="转化量 / CPA" value={fmtInt(rangeTotals.payments)} sub={`CPA ¥${cpa.toFixed(1)} · 在投 ${activeCampaigns.length} 个`} />
      </div>

      {/* Budget utilization strip */}
      <div className="panel px-4 py-2.5 flex items-center gap-4 flex-wrap text-[12px]">
        <div className="flex items-center gap-1.5 text-ink-700 font-medium">
          <Gauge size={14} className="text-brand-500" />
          <span>今日计划预算使用率</span>
        </div>
        <div className="flex-1 min-w-[160px] max-w-[360px] h-2 bg-[#f2f3f5] rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${budgetUsage >= 0.85 ? 'bg-[#f53f3f]' : 'bg-brand-500'}`}
            style={{ width: `${Math.min(100, budgetUsage * 100)}%` }}
          />
        </div>
        <span className="num font-semibold text-ink-900">{(budgetUsage * 100).toFixed(1)}%</span>
        <span className="text-ink-400 num">
          今日消耗 {fmtMoney(todayReport?.spend ?? 0, 0)} / 在投日预算 {fmtMoney(totalDailyBudget, 0)}
        </span>
        <span className="ml-auto text-ink-500">
          运行中 <strong className="num text-[#00a870]">{activeCampaigns.length}</strong> / 共 <strong className="num">{scopedCampaigns.length}</strong> 个计划
        </span>
      </div>

      {/* Main Trend + Anomaly Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-3">
        <Panel
          title="多维度投放趋势"
          extra={
            <Segmented
              size="sm"
              value={trendTab}
              onChange={setTrendTab}
              options={[
                { label: '消耗 / 成交', value: 'spend_gmv' as TrendTab },
                { label: '曝光 / 点击', value: 'traffic' as TrendTab },
                { label: '转化 / CPA', value: 'conversion' as TrendTab },
                { label: 'ROI 趋势', value: 'roi' as TrendTab },
              ]}
            />
          }
        >
          {trendData.length ? (
            <TrendChart data={trendData} series={trendSeries} height={260} />
          ) : (
            <EmptyState text="当前时间区间暂无投放数据" sub="创建计划并点击顶部「开始投放」，系统将按模拟小时生成动态曲线" />
          )}
        </Panel>

        <Panel
          title={
            <span className="flex items-center gap-1.5">
              <span>投放异常提醒</span>
              {anomalies.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#fff1f0] text-[#f53f3f] text-[11px] num">{anomalies.length}</span>
              )}
            </span>
          }
          extra={<button className="btn-text h-6 text-[11px]" onClick={() => navigate('optimization')}>优化中心</button>}
          bodyClass="p-0"
        >
          {anomalies.length ? (
            <div className="divide-y divide-line max-h-[292px] overflow-auto">
              {anomalies.slice(0, 8).map((a) => (
                <div
                  key={a.id}
                  onClick={() => a.campaignId ? navigate('detail', a.campaignId) : navigate('finance')}
                  className="px-4 py-2.5 hover:bg-[#f9fafb] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[12px] font-medium text-ink-900 truncate">
                      <AlertTriangle size={13} className={a.severity === 'high' ? 'text-[#f53f3f] shrink-0' : 'text-[#ff7d00] shrink-0'} />
                      <span className="truncate">{a.title}</span>
                    </span>
                    {a.metricLabel && (
                      <span className={`tag shrink-0 num ${a.severity === 'high' ? 'bg-[#fff1f0] text-[#f53f3f]' : 'bg-[#fff7e8] text-[#d46b08]'}`}>
                        {a.metricLabel}
                      </span>
                    )}
                  </div>
                  {a.campaignName && <div className="text-[11px] text-brand-500 mt-0.5 truncate">{a.campaignName}</div>}
                  <p className="text-[11px] text-ink-500 mt-1 leading-4 line-clamp-2">{a.detail}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 text-[12px] text-ink-500 leading-6">
              当前暂无高危投放异常。系统实时监测消耗过快、预算耗尽、点击率下滑、CPA 飙升、长期无消耗与账户余额不足 6 类核心风险。
            </div>
          )}
        </Panel>
      </div>

      {/* Bottom: Ranked Campaigns + Market Events & Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-3">
        <Panel
          title="广告计划表现排行"
          extra={<button className="btn-text h-6 text-[12px]" onClick={() => navigate('campaigns')}>全部计划 <ArrowUpRight size={13} /></button>}
          bodyClass="p-0"
        >
          {ranked.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px]">
                <thead>
                  <tr>
                    <th className="th">计划名称</th>
                    <th className="th">推广商家</th>
                    <th className="th">状态</th>
                    <th className="th text-right">累计消耗</th>
                    <th className="th text-right">成交金额</th>
                    <th className="th text-right">CTR</th>
                    <th className="th text-right">CPA</th>
                    <th className="th text-right">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.map((c) => {
                    const cRoi = safeDiv(c.metrics.transactionAmount, c.metrics.spend)
                    const cCtr = safeDiv(c.metrics.clicks, c.metrics.impressions)
                    const cCpa = safeDiv(c.metrics.spend, c.metrics.payments)
                    return (
                      <tr key={c.id} className="hover:bg-[#f9fafb] cursor-pointer" onClick={() => navigate('detail', c.id)}>
                        <td className="cell font-medium text-ink-900 max-w-[180px] truncate">{c.name}</td>
                        <td className="cell max-w-[130px] truncate">{getMerchant(c.merchantId)?.name ?? '-'}</td>
                        <td className="cell"><StatusTag status={c.status} /></td>
                        <td className="cell text-right num">{fmtCompact(c.metrics.spend)}</td>
                        <td className="cell text-right num text-[#00a870]">{fmtCompact(c.metrics.transactionAmount)}</td>
                        <td className="cell text-right num">{fmtPct(cCtr)}</td>
                        <td className="cell text-right num">¥{cCpa.toFixed(1)}</td>
                        <td className={`cell text-right num font-semibold ${cRoi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{cRoi.toFixed(2)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState text="暂无广告计划" sub="创建推广计划或加载示例组合后即可查看排行" />
          )}
        </Panel>

        <div className="space-y-3">
          <Panel title="当前市场动态" bodyClass="py-3">
            {activeEvents.length ? (
              <div className="space-y-2">
                {activeEvents.map((e) => (
                  <div key={e.id} className="p-2.5 rounded border border-[#ffe4b8] bg-[#fff9ee]">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-[#d46b08]">{e.name}</span>
                      <span className="text-[10px] text-ink-400 num">{Math.max(1, Math.ceil((e.startedAt + e.durationMs - lastTick) / 3600000))}h 后结束</span>
                    </div>
                    <p className="text-[11px] text-ink-500 mt-1 leading-4">{eventSummary(e)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[12px] text-ink-500 leading-5">当前大盘平稳，无正在生效的竞价波动或节假日事件。</div>
            )}
          </Panel>

          <Panel title="最近操作日志" bodyClass="p-0">
            <div className="divide-y divide-line max-h-[210px] overflow-auto">
              {logs.slice(-6).reverse().map((log) => (
                <div key={log.id} className="px-4 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-ink-700">{log.action}</span>
                    <span className="text-[10px] text-ink-400 num">{fmtTime(log.timestamp)}</span>
                  </div>
                  <p className="text-[11px] text-ink-500 mt-0.5 leading-4 line-clamp-1">{log.detail}</p>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
