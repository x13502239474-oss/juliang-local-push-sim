import { useMemo, useState, type ElementType } from 'react'
import {
  Wallet, TrendingDown, Receipt, CircleDollarSign, Landmark, MinusCircle,
  TrendingUp, Scale, PlusCircle, Lock, Unlock, ArrowDownLeft, SlidersHorizontal, Download,
} from 'lucide-react'
import type { Transaction, DailyReport, TransactionType } from '@/types'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { Panel, EmptyState, Segmented, Modal, Field } from '@/components/ui'
import { CompareBar } from '@/components/charts'
import { fmtCompact, fmtMoney, fmtTime, safeDiv } from '@/utils/format'
import { exportToCsv } from '@/utils/export'

type Tab = 'flow' | 'daily' | 'monthly'
type ActionModal = null | 'recharge' | 'refund' | 'freeze' | 'release' | 'adjust'

const TYPE_LABEL: Record<TransactionType, string> = {
  initial: '初始资金',
  ad_spend: '广告消耗',
  settlement: '商家结算分成',
  agency_fee: '代理服务费',
  operating_cost: '运营成本',
  recharge: '账户充值',
  refund: '余额退款',
  budget_freeze: '预算冻结',
  budget_release: '预算释放',
  adjustment: '账户调账',
}

const TYPE_COLOR: Record<TransactionType, string> = {
  initial: 'bg-brand-50 text-brand-500',
  ad_spend: 'bg-[#fff1f0] text-[#f53f3f]',
  settlement: 'bg-[#e8ffea] text-[#00a870]',
  agency_fee: 'bg-[#e8ffea] text-[#00b42a]',
  operating_cost: 'bg-[#f2f3f5] text-ink-500',
  recharge: 'bg-[#e8ffea] text-[#00a870]',
  refund: 'bg-[#fff7e8] text-[#d46b08]',
  budget_freeze: 'bg-[#f0f5ff] text-[#2f54eb]',
  budget_release: 'bg-[#e6fffb] text-[#08979c]',
  adjustment: 'bg-[#f9f0ff] text-[#722ed1]',
}

function FinanceCard({ label, value, sub, icon: Icon, tone }: {
  label: string; value: string; sub: string; icon: ElementType; tone: string
}) {
  return (
    <div className="panel px-4 py-3.5 flex items-start justify-between">
      <div className="min-w-0">
        <div className="text-[12px] text-ink-500">{label}</div>
        <div className={`text-[18px] font-semibold num mt-1 leading-6 truncate ${tone}`}>{value}</div>
        <div className="text-[11px] text-ink-400 mt-1 truncate">{sub}</div>
      </div>
      <div className="w-8 h-8 rounded bg-[#f7f8fa] text-ink-500 flex items-center justify-center shrink-0"><Icon size={16} /></div>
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
  }), { spend: 0, transactionAmount: 0, orders: 0, settlement: 0, agencyFee: 0, operatingCost: 0, profit: 0 })
}

export default function Finance() {
  const account = useSimStore((s) => s.account)
  const transactions = useSimStore((s) => s.transactions)
  const dailyReports = useSimStore((s) => s.dailyReports)
  const lastTick = useSimStore((s) => s.lastTick)
  const recharge = useSimStore((s) => s.recharge)
  const refund = useSimStore((s) => s.refund)
  const freezeBudget = useSimStore((s) => s.freezeBudget)
  const releaseBudget = useSimStore((s) => s.releaseBudget)
  const adjustAccount = useSimStore((s) => s.adjustAccount)
  const showToast = useUiStore((s) => s.showToast)

  const [tab, setTab] = useState<Tab>('flow')
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(60)
  const [modal, setModal] = useState<ActionModal>(null)
  const [amount, setAmount] = useState(500000)
  const [note, setNote] = useState('')

  const allFilteredFlow = useMemo(() => transactions
    .filter((t) => typeFilter === 'all' || t.type === typeFilter)
    .filter((t) => !search.trim() || t.description.toLowerCase().includes(search.trim().toLowerCase()))
    .slice().reverse(), [transactions, typeFilter, search])

  const visibleFlow = useMemo(() => allFilteredFlow.slice(0, limit), [allFilteredFlow, limit])

  const monthly = useMemo(() => {
    const map = new Map<string, DailyReport[]>()
    for (const r of dailyReports) {
      const key = r.date.slice(0, 7)
      map.set(key, [...(map.get(key) ?? []), r])
    }
    return Array.from(map.entries()).map(([month, rows]) => ({ month, ...aggregate(rows) })).reverse()
  }, [dailyReports])

  const roi = safeDiv(account.totalTransactionAmount, account.totalAdSpend)
  const totalAssets = account.balance + (account.frozenBalance ?? 0)
  const expectedAssets =
    account.initialCapital +
    (account.totalRecharge ?? 0) -
    (account.totalRefund ?? 0) +
    (account.totalAdjustment ?? 0) +
    account.totalProfit
  const balanced = Math.abs(totalAssets - expectedAssets) < 0.05

  const openAction = (type: ActionModal, defAmount: number) => {
    setModal(type)
    setAmount(defAmount)
    setNote('')
  }

  const submitAction = () => {
    let ok = false
    if (modal === 'recharge') ok = recharge(amount, note)
    else if (modal === 'refund') ok = refund(amount, note)
    else if (modal === 'freeze') ok = freezeBudget(amount, note)
    else if (modal === 'release') ok = releaseBudget(amount, note)
    else if (modal === 'adjust') ok = adjustAccount(amount, note)

    if (!ok) {
      showToast('操作失败：请检查金额是否有效或余额/冻结金额是否充足', 'error')
      return
    }
    showToast('资金操作已执行并写入财务流水')
    setModal(null)
  }

  const exportFlow = () => {
    exportToCsv(
      `巨量本地推_资金流水_${new Date().toISOString().slice(0, 10)}.csv`,
      ['时间', '类型', '变动金额', '变动后余额', '说明'],
      allFilteredFlow.map((t) => [fmtTime(t.timestamp), TYPE_LABEL[t.type], t.amount.toFixed(2), t.balanceAfter.toFixed(2), t.description]),
    )
    showToast(`已导出 ${allFilteredFlow.length} 条资金流水`)
  }

  const structure = [
    { name: '广告消耗', value: account.totalAdSpend },
    { name: '运营成本', value: account.totalOperatingCost },
    { name: '结算分成', value: account.totalSettlement },
    { name: '服务收入', value: account.totalAgencyFee },
  ].filter((x) => x.value > 0)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[18px] font-semibold text-ink-900">账户资金与财务中心</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">
            资金守恒核对：<span className="num text-ink-900">{fmtMoney(totalAssets)}</span>
            <span className={`ml-2 font-medium ${balanced ? 'text-[#00a870]' : 'text-[#f53f3f]'}`}>
              {balanced ? '✓ 账实完全平衡' : '✗ 账目异常'}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button className="btn-primary h-8 text-[12px]" onClick={() => openAction('recharge', 1000000)}><PlusCircle size={13} />充值</button>
          <button className="btn-default h-8 text-[12px]" onClick={() => openAction('freeze', 500000)}><Lock size={13} />预算冻结</button>
          <button className="btn-default h-8 text-[12px]" disabled={!account.frozenBalance} onClick={() => openAction('release', Math.min(500000, account.frozenBalance))}><Unlock size={13} />预算释放</button>
          <button className="btn-default h-8 text-[12px]" onClick={() => openAction('refund', 200000)}><ArrowDownLeft size={13} />退款</button>
          <button className="btn-default h-8 text-[12px]" onClick={() => openAction('adjust', 100000)}><SlidersHorizontal size={13} />账户调账</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <FinanceCard label="可用余额" value={fmtMoney(account.balance)} sub={`冻结预算 ${fmtMoney(account.frozenBalance ?? 0)}`} icon={Wallet} tone="text-brand-500" />
        <FinanceCard label="累计广告消耗" value={fmtMoney(account.totalAdSpend)} sub="已消耗投放费用" icon={TrendingDown} tone="text-[#f53f3f]" />
        <FinanceCard label="商家成交金额" value={fmtMoney(account.totalTransactionAmount)} sub={`综合 ROI ${roi.toFixed(2)}`} icon={Receipt} tone="text-ink-900" />
        <FinanceCard
          label="实际经营净利润"
          value={fmtMoney(account.totalProfit)}
          sub={account.totalProfit >= 0 ? '经营盈利（盈亏平衡 ROI≈3.2）' : '经营亏损'}
          icon={account.totalProfit >= 0 ? TrendingUp : TrendingDown}
          tone={account.totalProfit >= 0 ? 'text-[#00a870]' : 'text-[#f53f3f]'}
        />
        <FinanceCard label="商家结算分成" value={fmtMoney(account.totalSettlement)} sub="按成交额 ~30% 结算" icon={Landmark} tone="text-[#00a870]" />
        <FinanceCard label="代理服务收入" value={fmtMoney(account.totalAgencyFee)} sub="按消耗 15% 计提" icon={CircleDollarSign} tone="text-[#00a870]" />
        <FinanceCard label="运营成本" value={fmtMoney(account.totalOperatingCost)} sub="消耗 4% + 成交额 2%" icon={MinusCircle} tone="text-ink-700" />
        <FinanceCard label="充值 / 退款 / 调账" value={fmtCompact((account.totalRecharge ?? 0) - (account.totalRefund ?? 0) + (account.totalAdjustment ?? 0))} sub={`初始资金 ${fmtCompact(account.initialCapital)}`} icon={Scale} tone="text-ink-900" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3">
        <Panel title="每日净利润趋势">
          {dailyReports.length ? (
            <CompareBar
              data={dailyReports.slice(-30).map((r) => ({ name: r.date.slice(5), 净利润: Number(r.profit.toFixed(0)) }))}
              valueKey="净利润"
              height={210}
              color={account.totalProfit >= 0 ? '#00b42a' : '#f53f3f'}
            />
          ) : <EmptyState text="暂无每日财务报表" />}
        </Panel>
        <Panel title="收支结构对比">
          {structure.length ? <CompareBar data={structure} valueKey="value" height={210} color="#3370ff" /> : <EmptyState text="暂无收支数据" />}
        </Panel>
      </div>

      <Panel bodyClass="p-0">
        <div className="flex items-center justify-between px-4 py-3 border-b border-line gap-2 flex-wrap">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { label: `资金流水 (${transactions.length})`, value: 'flow' as Tab },
              { label: '每日报表', value: 'daily' as Tab },
              { label: '月度报表', value: 'monthly' as Tab },
            ]}
          />
          {tab === 'flow' && (
            <div className="flex items-center gap-2 flex-wrap">
              <select className="field w-[132px] h-7" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}>
                <option value="all">全部流水类型</option>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input className="field w-[200px] h-7" placeholder="搜索流水说明" value={search} onChange={(e) => setSearch(e.target.value)} />
              <button className="btn-default h-7 text-[12px]" onClick={exportFlow}><Download size={12} />导出流水</button>
            </div>
          )}
        </div>

        {tab === 'flow' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px]">
                <thead><tr>
                  <th className="th">时间（模拟）</th><th className="th">流水类型</th>
                  <th className="th text-right">变动金额</th><th className="th text-right">变动后可用余额</th>
                  <th className="th">说明</th>
                </tr></thead>
                <tbody>
                  {visibleFlow.map((t) => (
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
              {!visibleFlow.length && <EmptyState text="暂无符合条件的资金流水" />}
            </div>
            {limit < allFilteredFlow.length && (
              <div className="px-4 py-3 border-t border-line text-center">
                <button className="btn-default" onClick={() => setLimit(limit + 100)}>
                  加载更多（已显示 {visibleFlow.length} / {allFilteredFlow.length}）
                </button>
              </div>
            )}
          </>
        )}

        {tab === 'daily' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px]">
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
            <table className="w-full min-w-[920px]">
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

      {/* Financial Operation Modal */}
      <Modal
        open={!!modal}
        title={{ recharge: '账户充值', refund: '申请余额退款', freeze: '专项预算冻结', release: '释放冻结预算', adjust: '账户财务调账' }[modal ?? 'recharge']}
        onClose={() => setModal(null)}
        width={440}
        footer={
          <>
            <button className="btn-default" onClick={() => setModal(null)}>取消</button>
            <button className="btn-primary" onClick={submitAction}>确认执行</button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-3 rounded bg-[#f7f8fa] text-[12px] text-ink-600 flex justify-between">
            <span>当前可用余额：<strong className="num text-ink-900">{fmtMoney(account.balance)}</strong></span>
            <span>已冻结：<strong className="num text-brand-500">{fmtMoney(account.frozenBalance ?? 0)}</strong></span>
          </div>
          <Field label={modal === 'adjust' ? '调账金额（正数为调增，负数为调减）' : '操作金额（元）'} required>
            <input type="number" step={10000} className="field" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          </Field>
          <Field label="备注说明">
            <input className="field" placeholder="选填，将记录到资金流水" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
