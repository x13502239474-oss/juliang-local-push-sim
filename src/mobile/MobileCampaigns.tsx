import { useMemo, useState } from 'react'
import { Search, Plus, Play, Pause, MoreHorizontal, Edit3, Copy, Trash2, ArrowUpDown } from 'lucide-react'
import type { Campaign, CampaignStatus } from '@/types'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { StatusTag, EmptyState, BottomSheet, Field } from '@/components/ui'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtMoney, safeDiv } from '@/utils/format'

type SortBy = 'todaySpend' | 'roi' | 'spend' | 'createdAt'

export default function MobileCampaigns() {
  const campaigns = useSimStore((s) => s.campaigns)
  const dailyMetrics = useSimStore((s) => s.dailyCampaignMetrics)
  const lastTick = useSimStore((s) => s.lastTick)
  const changeStatus = useSimStore((s) => s.changeStatus)
  const updateCampaign = useSimStore((s) => s.updateCampaign)
  const duplicateCampaign = useSimStore((s) => s.duplicateCampaign)
  const deleteCampaign = useSimStore((s) => s.deleteCampaign)

  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | CampaignStatus>('all')
  const [sortBy, setSortBy] = useState<SortBy>('todaySpend')
  const [sortSheet, setSortSheet] = useState(false)
  const [actionTarget, setActionTarget] = useState<Campaign | null>(null)
  const [budgetTarget, setBudgetTarget] = useState<Campaign | null>(null)
  const [budgetVal, setBudgetVal] = useState(0)

  const today = dateKey(lastTick)
  const todayMap = useMemo(() => {
    const map: Record<string, { spend: number; gmv: number }> = {}
    for (const m of dailyMetrics) {
      if (m.date !== today) continue
      const prev = map[m.campaignId] ?? { spend: 0, gmv: 0 }
      prev.spend += m.spend
      prev.gmv += m.transactionAmount
      map[m.campaignId] = prev
    }
    return map
  }, [dailyMetrics, today])

  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    return campaigns
      .filter((c) => c.status !== 'deleted')
      .filter((c) => statusFilter === 'all' || c.status === statusFilter)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      .sort((a, b) => {
        if (sortBy === 'todaySpend') return (todayMap[b.id]?.spend ?? 0) - (todayMap[a.id]?.spend ?? 0)
        if (sortBy === 'roi') return safeDiv(b.metrics.transactionAmount, b.metrics.spend) - safeDiv(a.metrics.transactionAmount, a.metrics.spend)
        if (sortBy === 'createdAt') return b.createdAt - a.createdAt
        return b.metrics.spend - a.metrics.spend
      })
  }, [campaigns, search, statusFilter, sortBy, todayMap])

  const chips: { key: 'all' | CampaignStatus; label: string }[] = [
    { key: 'all', label: '全部' },
    { key: 'active', label: '投放中' },
    { key: 'paused', label: '已暂停' },
    { key: 'budget_exhausted', label: '预算不足' },
    { key: 'reviewing', label: '审核中' },
    { key: 'completed', label: '已结束' },
  ]

  return (
    <div className="space-y-3 pb-14">
      {/* Search + Sort */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-2.5 text-ink-400" />
          <input
            className="w-full h-9 pl-9 pr-3 bg-white border border-line rounded-xl text-[13px] outline-none focus:border-brand-500"
            placeholder="搜索计划名称或 ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          onClick={() => setSortSheet(true)}
          className="h-9 px-3 bg-white border border-line rounded-xl text-[12px] text-ink-700 flex items-center gap-1 shrink-0 active:bg-[#f2f3f5]"
        >
          <ArrowUpDown size={13} />排序
        </button>
      </div>

      {/* Horizontal Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {chips.map((c) => (
          <button
            key={c.key}
            onClick={() => setStatusFilter(c.key)}
            className={`h-8 px-3 rounded-full text-[12px] whitespace-nowrap shrink-0 border transition-colors ${statusFilter === c.key ? 'bg-brand-500 text-white border-brand-500 font-medium' : 'bg-white text-ink-600 border-line'}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Campaign Cards (Zero Horizontal Scroll Table) */}
      <div className="space-y-2.5">
        {list.map((c) => {
          const td = todayMap[c.id] ?? { spend: 0, gmv: 0 }
          const roi = safeDiv(c.metrics.transactionAmount, c.metrics.spend)
          const pct = Math.min(100, (td.spend / Math.max(1, c.dailyBudget)) * 100)
          return (
            <div key={c.id} className="bg-white rounded-xl border border-line p-3.5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1" onClick={() => navigate('detail', c.id)}>
                  <div className="text-[14px] font-semibold text-ink-900 truncate">{c.name}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <StatusTag status={c.status} />
                    <span className="text-[11px] text-ink-400">{c.goal}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {c.status === 'active' ? (
                    <button
                      onClick={() => { changeStatus(c.id, 'paused'); showToast('计划已暂停') }}
                      className="h-8 px-2.5 rounded-lg bg-[#fff7e8] text-[#d46b08] text-[12px] font-medium flex items-center gap-1 active:opacity-80"
                    >
                      <Pause size={12} />暂停
                    </button>
                  ) : c.status !== 'completed' ? (
                    <button
                      onClick={() => { changeStatus(c.id, 'active'); showToast('计划已启动投放') }}
                      className="h-8 px-2.5 rounded-lg bg-brand-50 text-brand-500 text-[12px] font-medium flex items-center gap-1 active:opacity-80"
                    >
                      <Play size={12} />启动
                    </button>
                  ) : null}
                  <button
                    onClick={() => setActionTarget(c)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-500 active:bg-[#f2f3f5]"
                    aria-label="更多操作"
                  >
                    <MoreHorizontal size={17} />
                  </button>
                </div>
              </div>

              {/* 3 Core KPIs */}
              <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-line/80" onClick={() => navigate('detail', c.id)}>
                <div>
                  <div className="text-[10px] text-ink-400">今日消耗</div>
                  <div className="text-[14px] font-semibold num text-ink-900 mt-0.5">{fmtCompact(td.spend)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-ink-400">今日成交</div>
                  <div className="text-[14px] font-semibold num text-[#00a870] mt-0.5">{fmtCompact(td.gmv)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-ink-400">综合 ROI</div>
                  <div className={`text-[14px] font-semibold num mt-0.5 ${roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{roi.toFixed(2)}</div>
                </div>
              </div>

              {/* Budget Progress + Quick Edit */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-[11px] text-ink-500 mb-1">
                  <span>日预算进度 <span className="num">{pct.toFixed(0)}%</span></span>
                  <button
                    onClick={() => { setBudgetTarget(c); setBudgetVal(c.dailyBudget) }}
                    className="text-brand-500 flex items-center gap-0.5 font-medium"
                  >
                    日预算 {fmtCompact(c.dailyBudget)} <Edit3 size={11} />
                  </button>
                </div>
                <div className="h-1.5 rounded-full bg-[#f2f3f5] overflow-hidden">
                  <div className={`h-full rounded-full ${pct >= 90 ? 'bg-[#f53f3f]' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            </div>
          )
        })}
        {!list.length && <EmptyState text="暂无符合条件的计划" sub="点击右下角「+」新建推广计划" />}
      </div>

      {/* Floating Create Button */}
      <button
        onClick={() => navigate('create')}
        className="fixed right-4 bottom-[74px] w-12 h-12 rounded-full bg-brand-500 text-white shadow-pop flex items-center justify-center active:scale-95 transition-transform z-20"
        aria-label="新建计划"
      >
        <Plus size={22} />
      </button>

      {/* Sort Bottom Sheet */}
      <BottomSheet open={sortSheet} title="排序方式" onClose={() => setSortSheet(false)}>
        <div className="space-y-1.5">
          {([
            ['todaySpend', '按今日消耗从高到低'],
            ['roi', '按综合 ROI 从高到低'],
            ['spend', '按累计消耗从高到低'],
            ['createdAt', '按创建时间从新到旧'],
          ] as [SortBy, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => { setSortBy(k); setSortSheet(false) }}
              className={`w-full h-11 px-3.5 rounded-xl text-left text-[14px] flex items-center justify-between ${sortBy === k ? 'bg-brand-50 text-brand-500 font-semibold' : 'text-ink-700 active:bg-[#f7f8fa]'}`}
            >
              <span>{label}</span>
              {sortBy === k && <span className="text-[12px]">✓</span>}
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* More Actions Bottom Sheet */}
      <BottomSheet open={!!actionTarget} title={actionTarget?.name ?? '计划操作'} onClose={() => setActionTarget(null)}>
        {actionTarget && (
          <div className="space-y-2">
            <button
              className="w-full h-11 px-4 rounded-xl bg-[#f7f8fa] text-ink-900 text-[14px] font-medium flex items-center gap-2.5 active:bg-[#eef0f3]"
              onClick={() => { const id = actionTarget.id; setActionTarget(null); navigate('detail', id) }}
            >
              查看完整详情与漏斗
            </button>
            <button
              className="w-full h-11 px-4 rounded-xl bg-[#f7f8fa] text-ink-900 text-[14px] font-medium flex items-center gap-2.5 active:bg-[#eef0f3]"
              onClick={() => { const t = actionTarget; setActionTarget(null); setBudgetTarget(t); setBudgetVal(t.dailyBudget) }}
            >
              <Edit3 size={16} className="text-brand-500" />修改日预算
            </button>
            <button
              className="w-full h-11 px-4 rounded-xl bg-[#f7f8fa] text-ink-900 text-[14px] font-medium flex items-center gap-2.5 active:bg-[#eef0f3]"
              onClick={() => { duplicateCampaign(actionTarget.id); showToast('已复制为新计划（暂停状态）'); setActionTarget(null) }}
            >
              <Copy size={16} className="text-ink-500" />复制计划
            </button>
            <button
              className="w-full h-11 px-4 rounded-xl bg-[#fff1f0] text-[#f53f3f] text-[14px] font-medium flex items-center gap-2.5 active:opacity-80"
              onClick={() => {
                const t = actionTarget
                setActionTarget(null)
                askConfirm({
                  title: '确认删除该计划？',
                  message: `删除「${t.name}」后将停止投放，历史消耗与财务流水仍完整保留。`,
                  danger: true, confirmText: '确认删除',
                  onConfirm: () => { deleteCampaign(t.id); showToast('计划已删除') },
                })
              }}
            >
              <Trash2 size={16} />删除计划
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Quick Budget Edit Bottom Sheet */}
      <BottomSheet
        open={!!budgetTarget}
        title="修改日预算"
        onClose={() => setBudgetTarget(null)}
        footer={
          <>
            <button className="btn-default flex-1 h-10 rounded-xl" onClick={() => setBudgetTarget(null)}>取消</button>
            <button
              className="btn-primary flex-1 h-10 rounded-xl"
              onClick={() => {
                if (!budgetTarget) return
                if (budgetVal <= 0) { showToast('日预算必须大于 0', 'error'); return }
                const apply = () => {
                  updateCampaign(budgetTarget.id, {
                    dailyBudget: budgetVal,
                    totalBudget: Math.max(budgetTarget.totalBudget, budgetVal),
                  })
                  showToast(`日预算已调整为 ${fmtMoney(budgetVal, 0)}`)
                  setBudgetTarget(null)
                }
                if (budgetVal >= 500000) {
                  askConfirm({
                    title: '大额预算修改确认',
                    message: `即将将「${budgetTarget.name}」日预算调整为 ${fmtMoney(budgetVal, 0)}，请确认是否继续？`,
                    confirmText: '确认调整',
                    onConfirm: apply,
                  })
                } else {
                  apply()
                }
              }}
            >
              保存预算
            </button>
          </>
        }
      >
        {budgetTarget && (
          <div className="space-y-3">
            <Field label={`计划「${budgetTarget.name}」日预算（元）`}>
              <input
                type="number"
                inputMode="numeric"
                className="field h-11 text-[16px]"
                value={budgetVal}
                onChange={(e) => setBudgetVal(Number(e.target.value))}
              />
            </Field>
            <div className="grid grid-cols-4 gap-2">
              {[50000, 100000, 300000, 800000].map((v) => (
                <button key={v} onClick={() => setBudgetVal(v)} className="h-9 rounded-lg border border-line text-[12px] text-ink-700 active:bg-brand-50">
                  {fmtCompact(v)}
                </button>
              ))}
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  )
}
