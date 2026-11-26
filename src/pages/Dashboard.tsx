import { useMemo, useState, type ElementType } from 'react'
import { ArrowUpRight, Wallet, TrendingDown, ShoppingCart, Activity, Megaphone, Receipt, CircleDollarSign } from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { Panel, EmptyState, StatusTag } from '@/components/ui'
import { TrendChart } from '@/components/charts'
import { DateRangeFilter, filterByRange, makeRange, type RangeState } from '@/components/filters'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtMoney, fmtTime, safeDiv } from '@/utils/format'
import { getMerchant } from '@/data/merchants'
import { activeEvents as activeEventsOf, eventSummary } from '@/engine/events'

function StatCard({
  label, value, sub, icon: Icon, tone = 'default',
}: {
  label: string
  value: string
  sub: string
  icon: ElementType
  tone?: 'default' | 'red' | 'green' | 'blue'
}) {
  const colors = {
    default: 'text-ink-900',
    red: 'text-[#f53f3f]',
    green: 'text-[#00a870]',
    blue: 'text-brand-500',
  }
  const iconColors = {
    default: 'bg-[#f2f3f5] text-ink-500',
    red: 'bg-[#fff1f0] text-[#f53f3f]',
    green: 'bg-[#e8ffea] text-[#00a870]',
    blue: 'bg-brand-50 text-brand-500',
  }
  return (
    <div className="panel px-4 py-3.5 flex items-start justify-between">
      <div>
        <div className="text-[12px] text-ink-500">{label}</div>
        <div className={`text-[22px] font-semibold num mt-1 leading-7 ${colors[tone]}`}>{value}</div>
        <div className="text-[11px] text-ink-400 mt-1 num">{sub}</div>
      </div>
      <div className={`w-8 h-8 rounded flex items-center justify-center ${iconColors[tone]}`}>
        <Icon size={17} />
      </div>
    </div>
  )
}

export default function Dashboard() {
  const account = useSimStore((s) => s.account)
  const campaigns = useSimStore((s) => s.campaigns)
  const reports = useSimStore((s) => s.dailyReports)
  const logs = useSimStore((s) => s.logs)
  const events = useSimStore((s) => s.events)
  const lastTick = useSimStore((s) => s.lastTick)
  const paused = useSimStore((s) => s.paused)
  const setPaused = useSimStore((s) => s.setPaused)
  const navigate = useUiStore((s) => s.navigate)
  const simDate = dateKey(lastTick)
  const [range, setRange] = useState<RangeState>(() => makeRange('today', simDate))

  const filtered = useMemo(() => filterByRange(reports, range, simDate), [reports, range, simDate])
  const sum = (key: string) => filtered.reduce((s, r) => s + Number((r as unknown as Record<string, number>)[key] ?? 0), 0)
  const spend = sum('spend')
  const gmv = sum('transactionAmount')
  const roi = safeDiv(gmv, spend)
  const activeCount = campaigns.filter((c) => c.status === 'active').length

  const trendData = filtered.map((r) => ({ label: r.date.slice(5), 广告消耗: r.spend, 成交金额: r.transactionAmount }))

  const ranked = useMemo(() => [...campaigns]
    .filter((c) => c.status !== 'deleted')
    .sort((a, b) => b.metrics.transactionAmount - a.metrics.transactionAmount)
    .slice(0, 8), [campaigns])

  const activeEvents = activeEventsOf(events, lastTick)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold text-ink-900">工作台</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">账户整体经营概览 · 模拟时间 {fmtTime(lastTick)}</p>
        </div>
        <DateRangeFilter value={range} onChange={setRange} simDate={simDate} />
      </div>

      {paused && campaigns.length === 0 && (
        <div className="flex items-center justify-between px-4 py-3 rounded border border-[#b8d0ff] bg-[#f2f7ff]">
          <div className="text-[13px] text-ink-700">
            账户已就绪，初始资金 <span className="font-semibold num">¥100,000,000</span>。创建推广计划后启动投放引擎，即可开始模拟竞价与资金结算。
          </div>
          <div className="flex gap-2 ml-4 shrink-0">
            <button className="btn-default" onClick={() => navigate('create')}>创建计划</button>
            <button className="btn-primary" onClick={() => setPaused(false)}>开始投放</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-4 gap-3">
        <StatCard label="可用资金" value={fmtMoney(account.balance)} sub={`初始资金 ${fmtCompact(account.initialCapital)}`} icon={Wallet} tone="blue" />
        <StatCard label="广告消耗" value={fmtMoney(spend)} sub={range.key === 'today' ? `累计 ${fmtCompact(account.totalAdSpend)}` : `筛选区间合计`} icon={TrendingDown} tone="red" />
        <StatCard label="成交金额" value={fmtMoney(gmv)} sub={range.key === 'today' ? `累计 ${fmtCompact(account.totalTransactionAmount)}` : `筛选区间合计`} icon={Receipt} tone="green" />
        <StatCard label="ROI" value={roi.toFixed(2)} sub={`成交金额 ÷ 广告消耗`} icon={Activity} tone={roi >= 3.2 ? 'green' : 'default'} />
        <StatCard label="累计广告消耗" value={fmtCompact(account.totalAdSpend)} sub={`账户总支出`} icon={TrendingDown} />
        <StatCard label="累计成交金额" value={fmtCompact(account.totalTransactionAmount)} sub={`为商家创造 GMV`} icon={CircleDollarSign} />
        <StatCard label="累计订单" value={account.totalOrders.toLocaleString('zh-CN')} sub={`支付成功订单`} icon={ShoppingCart} />
        <StatCard label="当前投放计划" value={String(activeCount)} sub={`全部计划 ${campaigns.length} 个`} icon={Megaphone} />
      </div>

      <div className="grid grid-cols-[1fr_300px] gap-3">
        <Panel
          title="消耗与成交趋势"
          extra={<span className="text-[11px] text-ink-400">{filtered.length} 天数据</span>}
        >
          {filtered.length ? (
            <TrendChart
              data={trendData}
              series={[
                { key: '广告消耗', name: '广告消耗', color: '#f53f3f', type: 'area' },
                { key: '成交金额', name: '成交金额', color: '#00a870', type: 'area' },
              ]}
              height={250}
            />
          ) : <EmptyState text="当前区间暂无投放数据" sub="启动投放引擎后将按小时生成趋势数据" />}
        </Panel>

        <Panel title="市场动态">
          {activeEvents.length ? (
            <div className="space-y-3">
              {activeEvents.map((e) => (
                <div key={e.id} className="p-3 rounded border border-[#ffe4b8] bg-[#fff9ee]">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-[#d46b08]">{e.name}</span>
                    <span className="text-[10px] text-ink-400 num">{Math.max(1, Math.ceil((e.startedAt + e.durationMs - lastTick) / 3600000))}h 后结束</span>
                  </div>
                  <p className="text-[11px] text-ink-500 mt-1.5 leading-5">{e.description}</p>
                  <p className="text-[11px] text-[#d46b08] mt-1.5">{eventSummary(e)}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[12px] text-ink-500 leading-6">
              当前市场运行平稳，无正在生效的经营事件。投放引擎会在模拟推进过程中随机触发节假日、行业爆发、竞价波动等事件，并直接改变后续竞价与转化结果。
            </div>
          )}
          <div className="mt-4 pt-3 border-t border-line text-[11px] text-ink-400 leading-5">
            结算口径：商家成交额按分成计入结算收入，另收广告代理服务费；广告消耗与运营成本从余额扣除。
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-[1fr_340px] gap-3">
        <Panel
          title="广告计划表现排行"
          extra={<button className="btn-text" onClick={() => navigate('campaigns')}>查看全部 <ArrowUpRight size={13} /></button>}
          bodyClass="p-0"
        >
          {ranked.length ? (
            <table className="w-full">
              <thead><tr>
                <th className="th">计划名称</th><th className="th">推广商家</th><th className="th">状态</th>
                <th className="th text-right">消耗</th><th className="th text-right">成交金额</th>
                <th className="th text-right">订单</th><th className="th text-right">ROI</th>
              </tr></thead>
              <tbody>
                {ranked.map((c) => {
                  const roi = safeDiv(c.metrics.transactionAmount, c.metrics.spend)
                  return (
                    <tr key={c.id} className="hover:bg-[#f9fafb] cursor-pointer" onClick={() => navigate('detail', c.id)}>
                      <td className="cell font-medium text-ink-900 max-w-[180px] truncate">{c.name}</td>
                      <td className="cell max-w-[160px] truncate">{getMerchant(c.merchantId)?.name ?? '-'}</td>
                      <td className="cell"><StatusTag status={c.status} /></td>
                      <td className="cell text-right num">{fmtCompact(c.metrics.spend)}</td>
                      <td className="cell text-right num text-[#00a870]">{fmtCompact(c.metrics.transactionAmount)}</td>
                      <td className="cell text-right num">{Math.round(c.metrics.payments).toLocaleString('zh-CN')}</td>
                      <td className={`cell text-right num font-medium ${roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{roi.toFixed(2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : <EmptyState text="暂无广告计划" sub="创建推广计划后将在此展示表现排行" />}
        </Panel>

        <Panel title="最近操作记录" bodyClass="p-0">
          <div className="divide-y divide-line max-h-[330px] overflow-auto">
            {logs.slice(-8).reverse().map((log) => (
              <div key={log.id} className="px-4 py-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-ink-700">{log.action}</span>
                  <span className="text-[10px] text-ink-400 num">{fmtTime(log.timestamp)}</span>
                </div>
                <p className="text-[11px] text-ink-500 mt-0.5 leading-4 line-clamp-2">{log.detail}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
