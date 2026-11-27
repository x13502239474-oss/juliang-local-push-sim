import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { Panel, EmptyState, Segmented } from '@/components/ui'
import { TrendChart, CompareBar, Funnel } from '@/components/charts'
import { DateRangeFilter, filterByRange } from '@/components/filters'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtMoney, fmtPct, safeDiv } from '@/utils/format'
import { exportToCsv } from '@/utils/export'
import { getMerchant } from '@/data/merchants'
import { getCreative } from '@/data/creatives'

type ChartMode = 'spend_gmv' | 'traffic' | 'conversion' | 'roi' | 'cpa'
type Dimension = 'date' | 'campaign' | 'adgroup' | 'creative' | 'store' | 'goal' | 'region'

interface DimRow {
  key: string
  name: string
  extra?: string
  spend: number
  gmv: number
  impressions: number
  clicks: number
  payments: number
}

export default function Reports() {
  const reports = useSimStore((s) => s.dailyReports)
  const campaigns = useSimStore((s) => s.campaigns)
  const cityStats = useSimStore((s) => s.cityStats)
  const hourStats = useSimStore((s) => s.hourStats)
  const lastTick = useSimStore((s) => s.lastTick)

  const range = useUiStore((s) => s.globalRange)
  const setRange = useUiStore((s) => s.setGlobalRange)
  const showToast = useUiStore((s) => s.showToast)

  const simDate = dateKey(lastTick)
  const [mode, setMode] = useState<ChartMode>('spend_gmv')
  const [dim, setDim] = useState<Dimension>('campaign')

  const filtered = useMemo(() => filterByRange(reports, range, simDate), [reports, range, simDate])

  const trendData = useMemo(() => filtered.map((r) => {
    const pay = r.payments ?? r.orders
    return {
      label: r.date.slice(5),
      广告消耗: Number(r.spend.toFixed(2)),
      成交金额: Number(r.transactionAmount.toFixed(2)),
      曝光量: Math.round(r.impressions),
      点击量: Math.round(r.clicks),
      转化量: Math.round(pay),
      ROI: Number(safeDiv(r.transactionAmount, r.spend).toFixed(2)),
      CPA: Number(safeDiv(r.spend, pay).toFixed(2)),
    }
  }), [filtered])

  const mainSeries = {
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
    ],
    roi: [{ key: 'ROI', name: 'ROI', color: '#3370ff', type: 'line' as const }],
    cpa: [{ key: 'CPA', name: 'CPA (元)', color: '#f53f3f', type: 'line' as const }],
  }[mode]

  // 7 种维度聚合（保留已删除计划的历史数据，确保报表口径完整）
  const dimRows = useMemo<DimRow[]>(() => {
    if (dim === 'date') {
      return filtered.map((r) => ({
        key: r.date,
        name: r.date,
        spend: r.spend,
        gmv: r.transactionAmount,
        impressions: r.impressions,
        clicks: r.clicks,
        payments: r.payments ?? r.orders,
      }))
    }
    if (dim === 'region') {
      return Object.entries(cityStats)
        .map(([city, m]) => ({
          key: city, name: city, spend: m.spend, gmv: m.transactionAmount,
          impressions: m.impressions, clicks: m.clicks, payments: m.payments,
        }))
        .sort((a, b) => b.spend - a.spend)
    }
    const map = new Map<string, DimRow>()
    const add = (key: string, name: string, m: { spend: number; transactionAmount: number; impressions: number; clicks: number; payments: number }, extra?: string, factor = 1) => {
      const prev = map.get(key) ?? { key, name, extra, spend: 0, gmv: 0, impressions: 0, clicks: 0, payments: 0 }
      prev.spend += m.spend * factor
      prev.gmv += m.transactionAmount * factor
      prev.impressions += m.impressions * factor
      prev.clicks += m.clicks * factor
      prev.payments += m.payments * factor
      map.set(key, prev)
    }

    for (const c of campaigns) {
      if (dim === 'campaign') {
        add(c.id, c.name, c.metrics, c.status === 'deleted' ? '已删除(历史)' : c.goal)
      } else if (dim === 'adgroup') {
        const gName = c.adGroupName || `${c.industry}默认广告组`
        add(`${c.id}-grp`, gName, c.metrics, c.name)
      } else if (dim === 'store') {
        const m = getMerchant(c.merchantId)
        add(c.merchantId, m?.name ?? c.merchantId, c.metrics, m?.city)
      } else if (dim === 'goal') {
        add(c.goal, c.goal, c.metrics)
      } else if (dim === 'creative') {
        const share = 1 / Math.max(1, c.creativeIds.length)
        for (const cid of c.creativeIds) {
          const cr = getCreative(cid)
          add(cid, cr?.name ?? cid, c.metrics, cr?.type === 'video' ? '视频' : '图片', share)
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.spend - a.spend)
  }, [dim, filtered, cityStats, campaigns])

  const totalFunnel = useMemo(() => campaigns.reduce((acc, c) => {
    acc.impressions += c.metrics.impressions
    acc.clicks += c.metrics.clicks
    acc.consultations += c.metrics.consultations
    acc.orders += c.metrics.orders
    acc.payments += c.metrics.payments
    acc.fulfillments += c.metrics.fulfillments
    return acc
  }, { impressions: 0, clicks: 0, consultations: 0, orders: 0, payments: 0, fulfillments: 0 }), [campaigns])

  const hourRows = Array.from({ length: 24 }, (_, h) => {
    const m = hourStats[String(h)]
    return { label: `${h}时`, 消耗: Number((m?.spend ?? 0).toFixed(0)), 成交: Number((m?.transactionAmount ?? 0).toFixed(0)) }
  })

  const dimLabel: Record<Dimension, string> = {
    date: '日期', campaign: '广告计划', adgroup: '广告组',
    creative: '广告创意', store: '门店/商家', goal: '营销目标', region: '投放地域',
  }

  const handleExport = () => {
    exportToCsv(
      `巨量本地推_数据报表_${dimLabel[dim]}_${simDate}.csv`,
      [dimLabel[dim], '曝光量', '点击量', 'CTR', '平均CPC', '转化量', '转化成本CPA', '广告消耗', '成交金额', 'ROI'],
      dimRows.map((r) => [
        r.name,
        Math.round(r.impressions),
        Math.round(r.clicks),
        fmtPct(safeDiv(r.clicks, r.impressions)),
        safeDiv(r.spend, r.clicks).toFixed(2),
        Math.round(r.payments),
        safeDiv(r.spend, r.payments).toFixed(2),
        r.spend.toFixed(2),
        r.gmv.toFixed(2),
        safeDiv(r.gmv, r.spend).toFixed(2),
      ]),
    )
    showToast(`已导出「按${dimLabel[dim]}」报表（共 ${dimRows.length} 行）`)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[18px] font-semibold text-ink-900">数据报表与专业分析</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">支持 7 大业务维度拆解、趋势分析与筛选结果一致导出</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DateRangeFilter value={range} onChange={setRange} simDate={simDate} />
          <button className="btn-default h-7 text-[12px]" disabled={!dimRows.length} onClick={handleExport}>
            <Download size={13} />导出报表 CSV
          </button>
        </div>
      </div>

      {/* Main Trend Chart */}
      <Panel
        title="核心指标趋势"
        extra={
          <Segmented
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { label: '消耗 / 成交', value: 'spend_gmv' as ChartMode },
              { label: '曝光 / 点击', value: 'traffic' as ChartMode },
              { label: '转化趋势', value: 'conversion' as ChartMode },
              { label: 'ROI 趋势', value: 'roi' as ChartMode },
              { label: 'CPA 趋势', value: 'cpa' as ChartMode },
            ]}
          />
        }
      >
        {trendData.length ? (
          <TrendChart data={trendData} series={mainSeries} height={260} />
        ) : (
          <EmptyState text="当前时间范围暂无趋势数据" sub="启动模拟投放后将按日/小时同步生成" />
        )}
      </Panel>

      {/* Multi-dimension Analysis */}
      <Panel
        title="多维度明细与效果对比"
        extra={
          <Segmented
            size="sm"
            value={dim}
            onChange={setDim}
            options={[
              { label: '按计划', value: 'campaign' as Dimension },
              { label: '按广告组', value: 'adgroup' as Dimension },
              { label: '按创意', value: 'creative' as Dimension },
              { label: '按门店', value: 'store' as Dimension },
              { label: '按目标', value: 'goal' as Dimension },
              { label: '按地域', value: 'region' as Dimension },
              { label: '按日期', value: 'date' as Dimension },
            ]}
          />
        }
        bodyClass="p-0"
      >
        {dimRows.length ? (
          <>
            <div className="p-4 border-b border-line">
              <CompareBar
                data={dimRows.slice(0, 10).map((r) => ({ name: r.name.length > 8 ? `${r.name.slice(0, 8)}…` : r.name, 消耗: Number(r.spend.toFixed(0)) }))}
                valueKey="消耗"
                height={200}
                color="#3370ff"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px]">
                <thead>
                  <tr>
                    <th className="th">{dimLabel[dim]}</th>
                    <th className="th text-right">曝光量</th>
                    <th className="th text-right">点击量</th>
                    <th className="th text-right">CTR</th>
                    <th className="th text-right">CPC</th>
                    <th className="th text-right">转化量</th>
                    <th className="th text-right">CPA</th>
                    <th className="th text-right">广告消耗</th>
                    <th className="th text-right">成交金额</th>
                    <th className="th text-right">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {dimRows.map((r) => {
                    const ctr = safeDiv(r.clicks, r.impressions)
                    const cpc = safeDiv(r.spend, r.clicks)
                    const cpa = safeDiv(r.spend, r.payments)
                    const roi = safeDiv(r.gmv, r.spend)
                    return (
                      <tr key={r.key} className="hover:bg-[#f9fafb]">
                        <td className="cell font-medium text-ink-900 max-w-[240px] truncate" title={r.name}>
                          {r.name}
                          {r.extra && <span className="ml-1.5 text-[10px] text-ink-400">({r.extra})</span>}
                        </td>
                        <td className="cell text-right num">{Math.round(r.impressions).toLocaleString('zh-CN')}</td>
                        <td className="cell text-right num">{Math.round(r.clicks).toLocaleString('zh-CN')}</td>
                        <td className="cell text-right num">{fmtPct(ctr)}</td>
                        <td className="cell text-right num">¥{cpc.toFixed(2)}</td>
                        <td className="cell text-right num">{Math.round(r.payments).toLocaleString('zh-CN')}</td>
                        <td className="cell text-right num">¥{cpa.toFixed(2)}</td>
                        <td className="cell text-right num font-medium">{fmtMoney(r.spend)}</td>
                        <td className="cell text-right num text-[#00a870]">{fmtCompact(r.gmv)}</td>
                        <td className={`cell text-right num font-semibold ${roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{roi.toFixed(2)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <EmptyState text={`暂无「${dimLabel[dim]}」维度数据`} />
        )}
      </Panel>

      {/* Funnel & Hourly */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Panel title="全链路转化漏斗（累计）">
          <Funnel steps={[
            { label: '展示', value: totalFunnel.impressions, color: '#3370ff' },
            { label: '点击', value: totalFunnel.clicks, color: '#00b42a' },
            { label: '咨询', value: totalFunnel.consultations, color: '#ff7d00' },
            { label: '下单', value: totalFunnel.orders, color: '#f53f3f' },
            { label: '支付（转化）', value: totalFunnel.payments, color: '#722ed1' },
            { label: '核销', value: totalFunnel.fulfillments, color: '#14c9c9' },
          ]} />
        </Panel>
        <Panel title="24 小时时段投放分布（累计）">
          {campaigns.length ? (
            <TrendChart
              data={hourRows}
              series={[
                { key: '消耗', name: '广告消耗', color: '#f53f3f', type: 'area' },
                { key: '成交', name: '成交金额', color: '#00a870', type: 'area' },
              ]}
              height={220}
            />
          ) : (
            <EmptyState text="暂无时段数据" />
          )}
        </Panel>
      </div>
    </div>
  )
}
