import { useMemo, useState, type ElementType } from 'react'
import { Wallet, TrendingDown, Receipt, CircleDollarSign, Landmark, MinusCircle, TrendingUp, Scale } from 'lucide-react'
import type { Transaction, DailyReport } from '@/types'
import { useSimStore } from '@/store/useSimStore'
import { Panel, EmptyState, Segmented } from '@/components/ui'
import { CompareBar } from '@/components/charts'
import { fmtCompact, fmtMoney, fmtTime, safeDiv } from '@/utils/format'

type Tab = 'flow' | 'daily' | 'monthly'

const TYPE_LABEL: Record<Transaction['type'], string> = {
  initial: '初始资金',
  ad_spend: '广告消耗',
  settlement: '商家结算分成',
  agency_fee: '代理服务费',
  operating_cost: '运营成本',
}

const TYPE_COLOR: Record<Transaction['type'], string> = {
  initial: 'bg-brand-50 text-brand-500',
  ad_spend: 'bg-[#fff1f0] text-[#f53f3f]',
  settlement: 'bg-[#e8ffea] text-[#00a870]',
  agency_fee: 'bg-[#e8ffea] text-[#00b42a]',
  operating_cost: 'bg-[#f2f3f5] text-ink-500',
}

function FinanceCard({ label, value, sub, icon: Icon, tone }: {
  label: string
  value: string
  sub: string
  icon: ElementType
  tone: string
}) {
  return (
    <div className="panel px-4 py-3.5 flex items-start justify-between">
      <div>
        <div className="text-[12px] text-ink-500">{label}</div>
        <div className={`text-[19px] font-semibold num mt-1 leading-6 ${tone}`}>{value}</div>
        <div className="text-[11px] text-ink-400 mt-1">{sub}</div>
      </div>
      <div className="w-8 h-8 rounded bg-[#f7f8fa] text-ink-500 flex items-center justify-center"><Icon size={16} /></div>
    </div>
  )
}

function aggregate(rows: DailyReport[]) {
  return rows.reduce((a, r) => ({
    spend: a.spend + r.spend,
    transactionAmount: a.transactionAmount + r.transactionAmount,
    orders: a.orders + r.orders,
    settlement: a.settlement + r.settlement,
    agencyFee: a.agencyFee + r.agencyFee,
    operatingCost: a.operatingCost + r.operatingCost,
    profit: a.profit + r.profit,
    impressions: a.impressions + r.impressions,
    clicks: a.clicks + r.clicks,
  }), { spend: 0, transactionAmount: 0, orders: 0, settlement: 0, agencyFee: 0, operatingCost: 0, profit: 0, impressions: 0, clicks: 0 })
}

export default function Finance() {
  const account = useSimStore((s) => s.account)
  const transactions = useSimStore((s) => s.transactions)
  const dailyReports = useSimStore((s) => s.dailyReports)
  const lastTick = useSimStore((s) => s.lastTick)
  const [tab, setTab] = useState<Tab>('flow')
  const [typeFilter, setTypeFilter] = useState<'all' | Transaction['type']>('all')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(60)

  const filteredFlow = useMemo(() => transactions
    .filter((t) => typeFilter === 'all' || t.type === typeFilter)
    .filter((t) => !search.trim() || t.description.toLowerCase().includes(search.trim().toLowerCase()))
    .slice().reverse().slice(0, limit), [transactions, typeFilter, search, limit])

  const monthly = useMemo(() => {
    const map = new Map<string, DailyReport[]>()
    for (const r of dailyReports) {
      const key = r.date.slice(0, 7)
      map.set(key, [...(map.get(key) ?? []), r])
    }
    return Array.from(map.entries()).map(([month, rows]) => ({ month, ...aggregate(rows) })).reverse()
  }, [dailyReports])

  const roi = safeDiv(account.totalTransactionAmount, account.totalAdSpend)
  const balanceCheck = account.initialCapital + account.totalProfit

  const structure = [
    { name: '广告消耗', value: account.totalAdSpend },
    { name: '运营成本', value: account.totalOperatingCost },
    { name: '结算分成', value: account.totalSettlement },
    { name: '服务收入', value: account.totalAgencyFee },
  ].filter((x) => x.value > 0)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold text-ink-900">财务中心</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">资金、收支与利润管理 · 模拟时间 {fmtTime(lastTick)}</p>
        </div>
        <div className="text-[12px] text-ink-500">
          资金核对：<span className="num text-ink-900">{fmtMoney(balanceCheck)}</span>
          <span className="ml-2 text-[#00a870]">{Math.abs(balanceCheck - account.balance) < 0.01 ? '✓ 平衡' : '✗ 异常'}</span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <FinanceCard label="账户余额" value={fmtMoney(account.balance)} sub={`初始资金 ${fmtCompact(account.initialCapital)}`} icon={Wallet} tone="text-brand-500" />
        <FinanceCard label="累计广告消耗" value={fmtMoney(account.totalAdSpend)} sub="已支付平台的广告费" icon={TrendingDown} tone="text-[#f53f3f]" />
        <FinanceCard label="商家成交金额" value={fmtMoney(account.totalTransactionAmount)} sub="为商家创造的 GMV" icon={Receipt} tone="text-ink-900" />
        <FinanceCard label="综合 ROI" value={roi.toFixed(2)} sub="成交金额 ÷ 广告消耗" icon={CircleDollarSign} tone={roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'} />
        <FinanceCard label="商家结算收入" value={fmtMoney(account.totalSettlement)} sub="按成交额分成计入" icon={Landmark} tone="text-[#00a870]" />
        <FinanceCard label="广告代理服务收入" value={fmtMoney(account.totalAgencyFee)} sub="广告消耗的 15%" icon={CircleDollarSign} tone="text-[#00a870]" />
        <FinanceCard label="运营成本" value={fmtMoney(account.totalOperatingCost)} sub="广告消耗 4% + 成交额 2%" icon={MinusCircle} tone="text-ink-700" />
        <FinanceCard
          label="实际净利润"
          value={fmtMoney(account.totalProfit)}
          sub={account.totalProfit >= 0 ? '经营盈利' : '经营亏损'}
          icon={account.totalProfit >= 0 ? TrendingUp : TrendingDown}
          tone={account.totalProfit >= 0 ? 'text-[#00a870]' : 'text-[#f53f3f]'}
        />
      </div>

      <div className="grid grid-cols-[1fr_320px] gap-3">
        <Panel title="每日净利润趋势" extra={<span className="text-[11px] text-ink-400">结算 + 服务费 - 广告消耗 - 运营成本</span>}>
          {dailyReports.length ? (
            <CompareBar
              data={dailyReports.slice(-30).map((r) => ({ name: r.date.slice(5), 净利润: r.profit }))}
              valueKey="净利润"
              height={220}
              color={account.totalProfit >= 0 ? '#00b42a' : '#f53f3f'}
            />
          ) : <EmptyState text="暂无财务数据" sub="启动投放引擎后按日生成财务报表" />}
        </Panel>
        <Panel title="收支结构">
          {structure.length ? <CompareBar data={structure} valueKey="value" height={220} color="#3370ff" /> : <EmptyState text="暂无收支数据" />}
          <div className="mt-3 pt-3 border-t border-line text-[11px] text-ink-500 leading-5">
            盈亏平衡 ROI ≈ 3.2。ROI 高于该水平时，商家结算分成可覆盖广告消耗与运营成本；低于该水平将产生真实模拟亏损。
          </div>
        </Panel>
      </div>

      <Panel bodyClass="p-0">
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { label: '资金流水', value: 'flow' as Tab },
              { label: '每日报表', value: 'daily' as Tab },
              { label: '月度报表', value: 'monthly' as Tab },
            ]}
          />
          {tab === 'flow' && (
            <div className="flex items-center gap-2">
              <select className="field w-[132px] h-7" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}>
                <option value="all">全部收支类型</option>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input className="field w-[220px] h-7" placeholder="搜索流水说明" value={search} onChange={(e) => setSearch(e.target.value)} />
              <span className="text-[11px] text-ink-400 num">共 {transactions.length} 条</span>
            </div>
          )}
        </div>

        {tab === 'flow' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px]">
                <thead><tr>
                  <th className="th">时间（模拟）</th><th className="th">收支类型</th>
                  <th className="th text-right">金额</th><th className="th text-right">变动后余额</th>
                  <th className="th">关联说明</th>
                </tr></thead>
                <tbody>
                  {filteredFlow.map((t) => (
                    <tr key={t.id} className="hover:bg-[#f9fafb]">
                      <td className="cell num">{fmtTime(t.timestamp)}</td>
                      <td className="cell"><span className={`tag ${TYPE_COLOR[t.type]}`}>{TYPE_LABEL[t.type]}</span></td>
                      <td className={`cell text-right num font-medium ${t.amount >= 0 ? 'text-[#00a870]' : 'text-[#f53f3f]'}`}>
                        {t.amount >= 0 ? '+' : '-'}{fmtMoney(Math.abs(t.amount))}
                      </td>
                      <td className="cell text-right num">{fmtMoney(t.balanceAfter)}</td>
                      <td className="cell max-w-[360px] truncate" title={t.description}>{t.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filteredFlow.length && <EmptyState text="暂无符合条件的流水" />}
            </div>
            <div className="px-4 py-3 border-t border-line text-center">
              <button className="btn-default" disabled={limit >= filteredFlow.length && filteredFlow.length < limit} onClick={() => setLimit(limit + 100)}>加载更多</button>
            </div>
          </>
        )}

        {tab === 'daily' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px]">
              <thead><tr>
                <th className="th">日期</th><th className="th text-right">广告消耗</th><th className="th text-right">成交金额</th>
                <th className="th text-right">订单</th><th className="th text-right">结算收入</th><th className="th text-right">服务收入</th>
                <th className="th text-right">运营成本</th><th className="th text-right">净利润</th><th className="th text-right">ROI</th>
              </tr></thead>
              <tbody>
                {dailyReports.slice().reverse().map((r) => {
                  const rOI = safeDiv(r.transactionAmount, r.spend)
                  return (
                    <tr key={r.date} className="hover:bg-[#f9fafb]">
                      <td className="cell num">{r.date}</td>
                      <td className="cell text-right num text-[#f53f3f]">{fmtMoney(r.spend)}</td>
                      <td className="cell text-right num">{fmtMoney(r.transactionAmount)}</td>
                      <td className="cell text-right num">{r.orders.toLocaleString('zh-CN')}</td>
                      <td className="cell text-right num text-[#00a870]">{fmtMoney(r.settlement)}</td>
                      <td className="cell text-right num text-[#00a870]">{fmtMoney(r.agencyFee)}</td>
                      <td className="cell text-right num">{fmtMoney(r.operatingCost)}</td>
                      <td className={`cell text-right num font-medium ${r.profit >= 0 ? 'text-[#00a870]' : 'text-[#f53f3f]'}`}>{fmtMoney(r.profit)}</td>
                      <td className={`cell text-right num ${rOI >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{rOI.toFixed(2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!dailyReports.length && <EmptyState text="暂无每日报表" />}
          </div>
        )}

        {tab === 'monthly' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px]">
              <thead><tr>
                <th className="th">月份</th><th className="th text-right">广告消耗</th><th className="th text-right">成交金额</th>
                <th className="th text-right">订单</th><th className="th text-right">结算收入</th><th className="th text-right">服务收入</th>
                <th className="th text-right">运营成本</th><th className="th text-right">净利润</th><th className="th text-right">ROI</th>
              </tr></thead>
              <tbody>
                {monthly.map((r) => {
                  const rOI = safeDiv(r.transactionAmount, r.spend)
                  return (
                    <tr key={r.month} className="hover:bg-[#f9fafb]">
                      <td className="cell num font-medium">{r.month}</td>
                      <td className="cell text-right num text-[#f53f3f]">{fmtMoney(r.spend)}</td>
                      <td className="cell text-right num">{fmtMoney(r.transactionAmount)}</td>
                      <td className="cell text-right num">{r.orders.toLocaleString('zh-CN')}</td>
                      <td className="cell text-right num text-[#00a870]">{fmtMoney(r.settlement)}</td>
                      <td className="cell text-right num text-[#00a870]">{fmtMoney(r.agencyFee)}</td>
                      <td className="cell text-right num">{fmtMoney(r.operatingCost)}</td>
                      <td className={`cell text-right num font-medium ${r.profit >= 0 ? 'text-[#00a870]' : 'text-[#f53f3f]'}`}>{fmtMoney(r.profit)}</td>
                      <td className={`cell text-right num ${rOI >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{rOI.toFixed(2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!monthly.length && <EmptyState text="暂无月度报表" />}
          </div>
        )}
      </Panel>

      <Panel title="结算规则说明">
        <div className="text-[12px] text-ink-500 leading-7">
          本模拟中您扮演广告代理操盘方：为商家垫付广告消耗，商家按实际成交额的一定比例（约 30%）向您结算分成，同时按广告消耗收取 15% 代理服务费；运营成本为广告消耗的 4% 与成交额的 2%。
          <br />账户余额 = 初始资金 + 累计净利润，任何一笔收支都会实时反映在资金流水中。所有数据均为本地模拟，不产生真实资金往来。
          <span className="ml-2 inline-flex items-center gap-1 text-ink-700"><Scale size={13} />当前余额校验：{fmtMoney(account.balance)}</span>
        </div>
      </Panel>
    </div>
  )
}
