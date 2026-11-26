import { useMemo, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { Panel, EmptyState, Segmented } from '@/components/ui'
import { TrendChart, CompareBar, DistributionPie, Funnel } from '@/components/charts'
import { DateRangeFilter, filterByRange, makeRange, type RangeState } from '@/components/filters'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtMoney, safeDiv } from '@/utils/format'
import { INDUSTRIES } from '@/types'

type ChartMode = 'scale' | 'roi' | 'efficiency' | 'cost'

export default function Reports() {
  const reports = useSimStore((s) => s.dailyReports)
  const campaigns = useSimStore((s) => s.campaigns)
  const cityStats = useSimStore((s) => s.cityStats)
  const hourStats = useSimStore((s) => s.hourStats)
  const lastTick = useSimStore((s) => s.lastTick)
  const account = useSimStore((s) => s.account)
  const simDate = dateKey(lastTick)
  const [range, setRange] = useState<RangeState>(() => makeRange('7d', simDate))
  const [mode, setMode] = useState<ChartMode>('scale')

  const filtered = useMemo(() => filterByRange(reports, range, simDate), [reports, range, simDate])

  const mainSeries = {
    scale: [
      { key: '广告消耗', name: '广告消耗', color: '#f53f3f', type: 'area' as const },
      { key: '成交金额', name: '成交金额', color: '#00b42a', type: 'area' as const },
    ],
    roi: [{ key: 'ROI', name: 'ROI', color: '#3370ff', type: 'line' as const }],
    efficiency: [{ key: '点击率', name: '点击率 %', color: '#722ed1', type: 'line' as const }],
    cost: [
      { key: 'CPC', name: 'CPC', color: '#ff7d00', type: 'line' as const },
      { key: 'CPA', name: 'CPA', color: '#f53f3f', type: 'line' as const },
    ],
  }[mode]

  const trendData = filtered.map((r) => ({
    label: r.date.slice(5),
    广告消耗: r.spend,
    成交金额: r.transactionAmount,
    ROI: safeDiv(r.transactionAmount, r.spend),
    点击率: safeDiv(r.clicks, r.impressions) * 100,
    CPC: safeDiv(r.spend, r.clicks),
    CPA: safeDiv(r.spend, Math.round(r.orders)),
  }))

  const cityRows = Object.entries(cityStats)
    .map(([name, m]) => ({ name, 消耗: m.spend, 成交: m.transactionAmount, ROI: safeDiv(m.transactionAmount, m.spend), 点击: m.clicks }))
    .sort((a, b) => b.消耗 - a.消耗)
    .slice(0, 12)

  const industryRows = INDUSTRIES.map((ind) => {
    const list = campaigns.filter((c) => c.industry === ind)
    const spend = list.reduce((s, c) => s + c.metrics.spend, 0)
    const gmv = list.reduce((s, c) => s + c.metrics.transactionAmount, 0)
    return { name: ind, 消耗: spend, 成交: gmv, ROI: safeDiv(gmv, spend), 计划数: list.length }
  }).filter((r) => r.消耗 > 0).sort((a, b) => b.消耗 - a.消耗)

  // 画像分布由各计划真实人群定向与展示量加权推算
  const ageBuckets: [string, number, number][] = [
    ['18-24 岁', 18, 24], ['25-34 岁', 25, 34], ['35-44 岁', 35, 44], ['45-54 岁', 45, 54], ['55 岁以上', 55, 65],
  ]
  const ageRows = ageBuckets.map(([label, lo, hi]) => {
    let value = 0
    for (const c of campaigns) {
      const overlap = Math.max(0, Math.min(hi, c.targeting.ageMax) - Math.max(lo, c.targeting.ageMin) + 1)
      const span = Math.max(1, c.targeting.ageMax - c.targeting.ageMin + 1)
      value += c.metrics.impressions * (overlap / span)
    }
    return { name: label, value: Math.round(value) }
  }).filter((r) => r.value > 0)

  let male = 0, female = 0
  for (const c of campaigns) {
    const w = c.metrics.impressions
    if (c.targeting.gender === '男') male += w
    else if (c.targeting.gender === '女') female += w
    else { male += w * 0.52; female += w * 0.48 }
  }
  const genderRows = [
    { name: '男性', value: Math.round(male) },
    { name: '女性', value: Math.round(female) },
  ].filter((r) => r.value > 0)

  const hourRows = Array.from({ length: 24 }, (_, h) => {
    const m = hourStats[String(h)]
    return {
      label: `${h}`,
      消耗: m?.spend ?? 0,
      成交: m?.transactionAmount ?? 0,
      ROI: safeDiv(m?.transactionAmount ?? 0, m?.spend ?? 0),
    }
  })

  const total = campaigns.reduce((acc, c) => {
    acc.impressions += c.metrics.impressions
    acc.clicks += c.metrics.clicks
    acc.consultations += c.metrics.consultations
    acc.orders += c.metrics.orders
    acc.payments += c.metrics.payments
    acc.fulfillments += c.metrics.fulfillments
    return acc
  }, { impressions: 0, clicks: 0, consultations: 0, orders: 0, payments: 0, fulfillments: 0 })

  const hasData = filtered.length > 0 || campaigns.length > 0

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold text-ink-900">数据报表</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">广告投放效果多维分析 · 所有指标来自实际模拟结果</p>
        </div>
        <DateRangeFilter value={range} onChange={setRange} simDate={simDate} />
      </div>

      {!hasData && (
        <div className="panel"><EmptyState text="暂无报表数据" sub="创建计划并启动投放引擎后，系统将按小时生成完整报表" /></div>
      )}

      <Panel
        title="核心指标趋势"
        extra={<Segmented
          value={mode}
          onChange={setMode}
          size="sm"
          options={[
            { label: '消耗 / 成交', value: 'scale' },
            { label: 'ROI', value: 'roi' },
            { label: '点击率', value: 'efficiency' },
            { label: '点击 / 转化成本', value: 'cost' },
          ]}
        />}
      >
        {filtered.length ? (
          <TrendChart data={trendData} series={mainSeries} height={280} />
        ) : <EmptyState text="当前时间区间暂无数据" />}
      </Panel>

      <div className="grid grid-cols-2 gap-3">
        <Panel title="各城市投放对比" extra={<span className="text-[11px] text-ink-400">累计 · 按消耗排序</span>}>
          {cityRows.length ? (
            <div>
              <CompareBar data={cityRows} nameKey="name" valueKey="消耗" height={220} color="#3370ff" />
              <div className="mt-2 overflow-auto max-h-[150px]">
                <table className="w-full text-[12px]">
                  <thead><tr className="text-ink-500"><th className="th">城市</th><th className="th text-right">消耗</th><th className="th text-right">成交</th><th className="th text-right">ROI</th></tr></thead>
                  <tbody>{cityRows.map((r) => (
                    <tr key={r.name} className="hover:bg-[#f9fafb]">
                      <td className="cell">{r.name}</td>
                      <td className="cell text-right num">{fmtCompact(r.消耗)}</td>
                      <td className="cell text-right num text-[#00a870]">{fmtCompact(r.成交)}</td>
                      <td className={`cell text-right num ${r.ROI >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{r.ROI.toFixed(2)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          ) : <EmptyState text="暂无城市维度数据" />}
        </Panel>

        <Panel title="各行业投放对比" extra={<span className="text-[11px] text-ink-400">累计 · 按消耗排序</span>}>
          {industryRows.length ? (
            <div>
              <CompareBar data={industryRows} nameKey="name" valueKey="消耗" height={220} color="#00b42a" />
              <div className="mt-2 overflow-auto max-h-[150px]">
                <table className="w-full text-[12px]">
                  <thead><tr><th className="th">行业</th><th className="th text-right">计划数</th><th className="th text-right">消耗</th><th className="th text-right">ROI</th></tr></thead>
                  <tbody>{industryRows.map((r) => (
                    <tr key={r.name} className="hover:bg-[#f9fafb]">
                      <td className="cell">{r.name}</td>
                      <td className="cell text-right num">{r.计划数}</td>
                      <td className="cell text-right num">{fmtCompact(r.消耗)}</td>
                      <td className={`cell text-right num ${r.ROI >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{r.ROI.toFixed(2)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          ) : <EmptyState text="暂无行业维度数据" />}
        </Panel>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Panel title="用户年龄分布">
          {ageRows.length ? <DistributionPie data={ageRows} height={220} /> : <EmptyState text="暂无数据" />}
        </Panel>
        <Panel title="用户性别分布">
          {genderRows.length ? <DistributionPie data={genderRows} height={220} /> : <EmptyState text="暂无数据" />}
        </Panel>
        <Panel title="转化漏斗">
          <Funnel steps={[
            { label: '展示', value: total.impressions, color: '#3370ff' },
            { label: '点击', value: total.clicks, color: '#00b42a' },
            { label: '咨询', value: total.consultations, color: '#ff7d00' },
            { label: '下单', value: total.orders, color: '#f53f3f' },
            { label: '支付', value: total.payments, color: '#722ed1' },
            { label: '核销', value: total.fulfillments, color: '#14c9c9' },
          ]} />
        </Panel>
      </div>

      <Panel title="时段投放效果" extra={<span className="text-[11px] text-ink-400">累计 · 由实际竞价命中的小时统计</span>}>
        {campaigns.length ? (
          <TrendChart
            data={hourRows}
            series={[
              { key: '消耗', name: '广告消耗', color: '#f53f3f', type: 'area' },
              { key: '成交', name: '成交金额', color: '#00b42a', type: 'area' },
            ]}
            xKey="label"
            height={240}
          />
        ) : <EmptyState text="暂无时段数据" />}
        <div className="mt-2 flex items-start gap-2 text-[11px] text-ink-500 leading-5 bg-[#f7f8fa] rounded p-3">
          <BarChart3 size={14} className="shrink-0 mt-0.5" />
          行业高峰时段（如餐饮午晚餐、酒店夜间预订、休闲娱乐周末）会获得更高的流量与转化表现。可在计划中设置「高峰集中分配」或调整活跃时段来优化投放。
        </div>
      </Panel>

      <Panel title="指标口径说明" bodyClass="pt-3 pb-3">
        <div className="grid grid-cols-4 gap-x-6 gap-y-2 text-[11px] text-ink-500 leading-5">
          <div>点击率 CTR = 点击量 ÷ 展示量</div>
          <div>点击成本 CPC = 广告消耗 ÷ 点击量</div>
          <div>转化成本 CPA = 广告消耗 ÷ 支付订单</div>
          <div>ROI = 商家成交金额 ÷ 广告消耗</div>
          <div>咨询 / 下单 / 支付 / 核销为独立漏斗阶段，不可混算</div>
          <div>城市数据来自每次竞价实际命中的城市</div>
          <div>画像分布由计划定向与展示量加权推算</div>
          <div>盈亏平衡 ROI 约 3.2（含分成、服务费与运营成本）</div>
        </div>
        <div className="mt-3 text-[11px] text-ink-400">当前累计消耗 <span className="num">{fmtMoney(account.totalAdSpend)}</span></div>
      </Panel>
    </div>
  )
}
