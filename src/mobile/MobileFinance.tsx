import { useMemo, useState } from 'react'
import { PlusCircle, Lock, Unlock, ArrowDownLeft } from 'lucide-react'
import type { TransactionType } from '@/types'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { BottomSheet, EmptyState, Field } from '@/components/ui'
import { fmtCompact, fmtMoney, fmtTime } from '@/utils/format'

const TYPE_LABEL: Record<TransactionType, string> = {
  initial: '初始资金', ad_spend: '广告消耗', settlement: '商家结算', agency_fee: '代理服务费',
  operating_cost: '运营成本', recharge: '账户充值', refund: '余额退款',
  budget_freeze: '预算冻结', budget_release: '预算释放', adjustment: '账户调账',
}

export default function MobileFinance() {
  const account = useSimStore((s) => s.account)
  const transactions = useSimStore((s) => s.transactions)
  const recharge = useSimStore((s) => s.recharge)
  const refund = useSimStore((s) => s.refund)
  const freezeBudget = useSimStore((s) => s.freezeBudget)
  const releaseBudget = useSimStore((s) => s.releaseBudget)
  const showToast = useUiStore((s) => s.showToast)

  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all')
  const [sheet, setSheet] = useState<null | 'recharge' | 'refund' | 'freeze' | 'release'>(null)
  const [amount, setAmount] = useState(500000)
  const [note, setNote] = useState('')
  const [limit, setLimit] = useState(30)

  const filtered = useMemo(() => transactions
    .filter((t) => typeFilter === 'all' || t.type === typeFilter)
    .slice().reverse(), [transactions, typeFilter])

  const submit = () => {
    let ok = false
    if (sheet === 'recharge') ok = recharge(amount, note)
    else if (sheet === 'refund') ok = refund(amount, note)
    else if (sheet === 'freeze') ok = freezeBudget(amount, note)
    else if (sheet === 'release') ok = releaseBudget(amount, note)
    if (!ok) { showToast('金额无效或可用/冻结余额不足', 'error'); return }
    showToast('资金操作成功，流水已更新')
    setSheet(null)
  }

  return (
    <div className="space-y-3">
      {/* Balance Hero */}
      <div className="rounded-2xl bg-white border border-line p-4 shadow-sm">
        <div className="text-[12px] text-ink-500">账户可用余额</div>
        <div className="text-[26px] font-bold num text-brand-600 mt-1">{fmtMoney(account.balance, 2)}</div>
        <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-line text-[11px]">
          <div>
            <div className="text-ink-400">冻结预算</div>
            <div className="font-semibold num text-ink-900 mt-0.5">{fmtCompact(account.frozenBalance ?? 0)}</div>
          </div>
          <div>
            <div className="text-ink-400">累计消耗</div>
            <div className="font-semibold num text-[#f53f3f] mt-0.5">{fmtCompact(account.totalAdSpend)}</div>
          </div>
          <div>
            <div className="text-ink-400">实际净利润</div>
            <div className={`font-semibold num mt-0.5 ${account.totalProfit >= 0 ? 'text-[#00a870]' : 'text-[#f53f3f]'}`}>{fmtCompact(account.totalProfit)}</div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2 mt-3.5">
          <button onClick={() => { setSheet('recharge'); setAmount(1000000); setNote('') }} className="h-9 rounded-xl bg-brand-500 text-white text-[12px] font-medium flex items-center justify-center gap-1"><PlusCircle size={13} />充值</button>
          <button onClick={() => { setSheet('freeze'); setAmount(500000); setNote('') }} className="h-9 rounded-xl bg-[#f2f3f5] text-ink-700 text-[12px] font-medium flex items-center justify-center gap-1"><Lock size={13} />冻结</button>
          <button disabled={!account.frozenBalance} onClick={() => { setSheet('release'); setAmount(Math.min(500000, account.frozenBalance)); setNote('') }} className="h-9 rounded-xl bg-[#f2f3f5] text-ink-700 text-[12px] font-medium flex items-center justify-center gap-1 disabled:opacity-40"><Unlock size={13} />释放</button>
          <button onClick={() => { setSheet('refund'); setAmount(200000); setNote('') }} className="h-9 rounded-xl bg-[#f2f3f5] text-ink-700 text-[12px] font-medium flex items-center justify-center gap-1"><ArrowDownLeft size={13} />退款</button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {(['all', 'ad_spend', 'settlement', 'recharge', 'budget_freeze', 'refund'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTypeFilter(k)}
            className={`h-8 px-3 rounded-full text-[12px] whitespace-nowrap shrink-0 border ${typeFilter === k ? 'bg-brand-500 text-white border-brand-500 font-medium' : 'bg-white text-ink-600 border-line'}`}
          >
            {k === 'all' ? '全部流水' : TYPE_LABEL[k]}
          </button>
        ))}
      </div>

      {/* Transaction Cards */}
      <div className="bg-white rounded-xl border border-line overflow-hidden divide-y divide-line">
        {filtered.slice(0, limit).map((t) => (
          <div key={t.id} className="px-3.5 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-ink-900 truncate">{TYPE_LABEL[t.type]}</div>
              <div className="text-[11px] text-ink-500 truncate mt-0.5">{t.description}</div>
              <div className="text-[10px] text-ink-400 num mt-0.5">{fmtTime(t.timestamp)}</div>
            </div>
            <div className="text-right shrink-0">
              <div className={`text-[14px] font-semibold num ${t.amount >= 0 ? 'text-[#00a870]' : 'text-[#f53f3f]'}`}>
                {t.amount >= 0 ? '+' : '-'}{fmtCompact(Math.abs(t.amount))}
              </div>
              <div className="text-[10px] text-ink-400 num">余 {fmtCompact(t.balanceAfter)}</div>
            </div>
          </div>
        ))}
        {!filtered.length && <EmptyState text="暂无流水记录" />}
      </div>

      {limit < filtered.length && (
        <button className="btn-default w-full h-10 rounded-xl" onClick={() => setLimit(limit + 40)}>加载更多流水</button>
      )}

      {/* Action Bottom Sheet */}
      <BottomSheet
        open={!!sheet}
        title={{ recharge: '账户充值', refund: '申请余额退款', freeze: '冻结专项预算', release: '释放冻结预算' }[sheet ?? 'recharge']}
        onClose={() => setSheet(null)}
        footer={
          <>
            <button className="btn-default flex-1 h-10 rounded-xl" onClick={() => setSheet(null)}>取消</button>
            <button className="btn-primary flex-1 h-10 rounded-xl" onClick={submit}>确认执行</button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="操作金额（元）" required>
            <input type="number" inputMode="numeric" className="field h-11 text-[16px]" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          </Field>
          <Field label="备注说明">
            <input className="field h-10" placeholder="选填" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </BottomSheet>
    </div>
  )
}
