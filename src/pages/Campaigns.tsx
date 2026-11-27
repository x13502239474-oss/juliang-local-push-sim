import { useMemo, useState } from 'react'
import {
  Search, Plus, Copy, Pause, Play, Trash2, ChevronLeft, ChevronRight,
  ArrowUpDown, Download, RotateCcw, Edit3, BarChart3, RefreshCw, Sparkles,
} from 'lucide-react'
import type { Campaign, CampaignStatus } from '@/types'
import { GOALS, INDUSTRIES } from '@/types'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { Panel, StatusTag, EmptyState, Modal, Field } from '@/components/ui'
import { getMerchant } from '@/data/merchants'
import { getCreative } from '@/data/creatives'
import { fmtCompact, fmtDate, fmtMoney, fmtPct, safeDiv } from '@/utils/format'
import { exportToCsv } from '@/utils/export'

type LevelTab = 'campaign' | 'adgroup' | 'creative'
type SortKey = 'name' | 'spend' | 'transactionAmount' | 'roi' | 'ctr' | 'cpc' | 'orders' | 'impressions' | 'createdAt'

const PAGE_SIZE = 10

export default function Campaigns() {
  const campaigns = useSimStore((s) => s.campaigns)
  const activeAccountId = useSimStore((s) => s.activeAccountId)
  const changeStatus = useSimStore((s) => s.changeStatus)
  const resubmitCampaign = useSimStore((s) => s.resubmitCampaign)
  const updateCampaign = useSimStore((s) => s.updateCampaign)
  const deleteCampaign = useSimStore((s) => s.deleteCampaign)
  const duplicateCampaign = useSimStore((s) => s.duplicateCampaign)
  const batchStatus = useSimStore((s) => s.batchStatus)
  const batchDelete = useSimStore((s) => s.batchDelete)
  const loadSamplePortfolio = useSimStore((s) => s.loadSamplePortfolio)

  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)

  const [level, setLevel] = useState<LevelTab>('campaign')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | CampaignStatus>('all')
  const [goal, setGoal] = useState('all')
  const [industry, setIndustry] = useState('all')
  const [spendFilter, setSpendFilter] = useState<'all' | '0' | 'lt50k' | '50k_500k' | 'gt500k'>('all')
  const [roiFilter, setRoiFilter] = useState<'all' | 'lt2' | '2_3.2' | 'gt3.2'>('all')
  const [budgetFilter, setBudgetFilter] = useState<'all' | 'lt100k' | '100k_500k' | 'gt500k'>('all')
  const [createdFilter, setCreatedFilter] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('spend')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [selected, setSelected] = useState<string[]>([])
  const [pageNum, setPageNum] = useState(1)

  const [quickEdit, setQuickEdit] = useState<Campaign | null>(null)
  const [editBudget, setEditBudget] = useState(0)
  const [editTotalBudget, setEditTotalBudget] = useState(0)
  const [editBid, setEditBid] = useState(0)

  const scoped = useMemo(
    () => campaigns.filter((c) => c.status !== 'deleted' && (activeAccountId === 'all' || (c.accountId ?? 'acc-main') === activeAccountId)),
    [campaigns, activeAccountId],
  )

  const rows = useMemo(() => {
    const metric = (c: Campaign, key: SortKey): number => {
      const m = c.metrics
      switch (key) {
        case 'roi': return safeDiv(m.transactionAmount, m.spend)
        case 'ctr': return safeDiv(m.clicks, m.impressions)
        case 'cpc': return safeDiv(m.spend, m.clicks)
        case 'orders': return m.payments
        case 'spend': return m.spend
        case 'transactionAmount': return m.transactionAmount
        case 'impressions': return m.impressions
        case 'createdAt': return c.createdAt
        default: return 0
      }
    }
    const q = search.trim().toLowerCase()
    return scoped
      .filter((c) => status === 'all' || c.status === status)
      .filter((c) => goal === 'all' || c.goal === goal)
      .filter((c) => industry === 'all' || c.industry === industry)
      .filter((c) => !createdFilter || fmtDate(c.createdAt) === createdFilter)
      .filter((c) => {
        if (spendFilter === '0') return c.metrics.spend === 0
        if (spendFilter === 'lt50k') return c.metrics.spend > 0 && c.metrics.spend < 50000
        if (spendFilter === '50k_500k') return c.metrics.spend >= 50000 && c.metrics.spend <= 500000
        if (spendFilter === 'gt500k') return c.metrics.spend > 500000
        return true
      })
      .filter((c) => {
        const roi = safeDiv(c.metrics.transactionAmount, c.metrics.spend)
        if (roiFilter === 'lt2') return roi < 2
        if (roiFilter === '2_3.2') return roi >= 2 && roi < 3.2
        if (roiFilter === 'gt3.2') return roi >= 3.2
        return true
      })
      .filter((c) => {
        if (budgetFilter === 'lt100k') return c.dailyBudget < 100000
        if (budgetFilter === '100k_500k') return c.dailyBudget >= 100000 && c.dailyBudget <= 500000
        if (budgetFilter === 'gt500k') return c.dailyBudget > 500000
        return true
      })
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || (c.adGroupName ?? '').toLowerCase().includes(q) || (getMerchant(c.merchantId)?.name ?? '').toLowerCase().includes(q))
      .sort((a, b) => {
        if (sortKey === 'name') {
          const r = a.name.localeCompare(b.name, 'zh-CN')
          return sortDir === 'asc' ? r : -r
        }
        const diff = metric(a, sortKey) - metric(b, sortKey)
        return sortDir === 'asc' ? diff : -diff
      })
  }, [scoped, search, status, goal, industry, spendFilter, roiFilter, budgetFilter, createdFilter, sortKey, sortDir])

  const creativeRows = useMemo(() => {
    const out: { key: string; campaign: Campaign; creativeId: string; creativeName: string; type: string; quality: number; share: number }[] = []
    for (const c of rows) {
      const share = 1 / Math.max(1, c.creativeIds.length)
      for (const cid of c.creativeIds) {
        const cr = getCreative(cid)
        out.push({
          key: `${c.id}-${cid}`,
          campaign: c,
          creativeId: cid,
          creativeName: cr?.name ?? cid,
          type: cr?.type === 'video' ? '视频' : '图片',
          quality: cr?.quality ?? 0.75,
          share,
        })
      }
    }
    return out
  }, [rows])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(pageNum, totalPages)
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const allSelected = pageRows.length > 0 && pageRows.every((c) => selected.includes(c.id))

  const resetFilters = () => {
    setSearch(''); setStatus('all'); setGoal('all'); setIndustry('all')
    setSpendFilter('all'); setRoiFilter('all'); setBudgetFilter('all'); setCreatedFilter('')
    setPageNum(1)
  }

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
  }

  const handleExport = () => {
    exportToCsv(
      `巨量本地推_推广计划_${new Date().toISOString().slice(0, 10)}.csv`,
      ['计划名称', '计划ID', '状态', '营销目标', '推广商家', '行业', '日预算', '累计消耗', '曝光量', '点击量', 'CTR', 'CPC', '转化量', 'CPA', '成交金额', 'ROI', '创建时间'],
      rows.map((c) => {
        const m = c.metrics
        return [
          c.name, c.id, c.status, c.goal, getMerchant(c.merchantId)?.name ?? '-', c.industry,
          c.dailyBudget, m.spend.toFixed(2), Math.round(m.impressions), Math.round(m.clicks),
          fmtPct(safeDiv(m.clicks, m.impressions)), safeDiv(m.spend, m.clicks).toFixed(2),
          Math.round(m.payments), safeDiv(m.spend, m.payments).toFixed(2),
          m.transactionAmount.toFixed(2), safeDiv(m.transactionAmount, m.spend).toFixed(2),
          fmtDate(c.createdAt),
        ]
      }),
    )
    showToast(`已导出 ${rows.length} 条计划数据`)
  }

  const th = (label: string, key?: SortKey, align: 'left' | 'right' = 'left') => (
    <th
      className={`th ${align === 'right' ? 'text-right' : ''} ${key ? 'cursor-pointer select-none hover:text-brand-500' : ''}`}
      onClick={key ? () => toggleSort(key) : undefined}
    >
      <span className="inline-flex items-center gap-1">{label}{key === sortKey && <ArrowUpDown size={11} />}</span>
    </th>
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[18px] font-semibold text-ink-900">广告计划管理中心</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">
            共 <span className="num">{scoped.length}</span> 个计划 · 投放中 <span className="num text-[#00a870] font-medium">{scoped.filter((c) => c.status === 'active').length}</span> 个 ·
            预算不足 <span className="num text-[#fa541c]">{scoped.filter((c) => c.status === 'budget_exhausted').length}</span> 个
          </p>
        </div>
        <div className="flex items-center gap-2">
          {scoped.length === 0 && (
            <button className="btn-default" onClick={() => { loadSamplePortfolio(); showToast('已加载 5 个示例计划') }}>
              <Sparkles size={14} />加载示例计划
            </button>
          )}
          <button className="btn-default" disabled={!rows.length} onClick={handleExport}>
            <Download size={14} />导出 CSV
          </button>
          <button className="btn-primary" onClick={() => navigate('create')}>
            <Plus size={15} />新建推广计划
          </button>
        </div>
      </div>

      <Panel bodyClass="p-0">
        {/* Multi-level Hierarchy Tabs: 广告计划 / 广告组 / 广告创意 */}
        <div className="flex items-center justify-between border-b border-line px-4 bg-[#fafbfc]">
          <div className="flex items-center gap-1">
            {([
              ['campaign', `广告计划 (${rows.length})`],
              ['adgroup', `广告组 (${rows.length})`],
              ['creative', `广告创意 (${creativeRows.length})`],
            ] as [LevelTab, string][]).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setLevel(k)}
                className={`relative px-4 py-2.5 text-[13px] transition-colors ${level === k ? 'text-brand-500 font-semibold' : 'text-ink-500 hover:text-ink-900'}`}
              >
                {label}
                {level === k && <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-brand-500 rounded-t" />}
              </button>
            ))}
          </div>
          {selected.length > 0 && level === 'campaign' && (
            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-brand-500 font-medium">已选 {selected.length} 项</span>
              <button className="btn-default h-7 text-[12px]" onClick={() => { batchStatus(selected, 'active'); showToast(`已批量启动 ${selected.length} 个计划`); setSelected([]) }}><Play size={12} />批量启动</button>
              <button className="btn-default h-7 text-[12px]" onClick={() => { batchStatus(selected, 'paused'); showToast(`已批量暂停 ${selected.length} 个计划`); setSelected([]) }}><Pause size={12} />批量暂停</button>
              <button className="btn-danger h-7 text-[12px]" onClick={() => askConfirm({
                title: '批量删除计划',
                message: `确认删除已选中的 ${selected.length} 个计划？历史消耗与财务流水将完整保留。`,
                danger: true, confirmText: '确认删除',
                onConfirm: () => { batchDelete(selected); showToast(`已删除 ${selected.length} 个计划`); setSelected([]) },
              })}><Trash2 size={12} />批量删除</button>
            </div>
          )}
        </div>

        {/* Dense Filter Toolbar */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-line flex-wrap bg-white">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2.5 text-ink-400" />
            <input
              className="field w-[210px] pl-8"
              placeholder="搜索计划名 / ID / 广告组 / 商家"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPageNum(1) }}
            />
          </div>
          <select className="field w-[114px]" value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPageNum(1) }}>
            <option value="all">全部状态</option>
            <option value="active">投放中</option>
            <option value="paused">已暂停</option>
            <option value="budget_exhausted">预算不足</option>
            <option value="reviewing">审核中</option>
            <option value="rejected">审核未通过</option>
            <option value="not_started">未开始</option>
            <option value="completed">已结束</option>
          </select>
          <select className="field w-[118px]" value={goal} onChange={(e) => { setGoal(e.target.value); setPageNum(1) }}>
            <option value="all">全部营销目标</option>
            {GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <select className="field w-[112px]" value={industry} onChange={(e) => { setIndustry(e.target.value); setPageNum(1) }}>
            <option value="all">全部行业</option>
            {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
          <select className="field w-[112px]" value={spendFilter} onChange={(e) => { setSpendFilter(e.target.value as typeof spendFilter); setPageNum(1) }}>
            <option value="all">消耗范围</option>
            <option value="0">0 消耗</option>
            <option value="lt50k">&lt; 5万</option>
            <option value="50k_500k">5万 ~ 50万</option>
            <option value="gt500k">&gt; 50万</option>
          </select>
          <select className="field w-[108px]" value={roiFilter} onChange={(e) => { setRoiFilter(e.target.value as typeof roiFilter); setPageNum(1) }}>
            <option value="all">ROI 筛选</option>
            <option value="lt2">ROI &lt; 2.0</option>
            <option value="2_3.2">2.0 ~ 3.2</option>
            <option value="gt3.2">ROI ≥ 3.2</option>
          </select>
          <select className="field w-[114px]" value={budgetFilter} onChange={(e) => { setBudgetFilter(e.target.value as typeof budgetFilter); setPageNum(1) }}>
            <option value="all">日预算范围</option>
            <option value="lt100k">&lt; 10万</option>
            <option value="100k_500k">10万 ~ 50万</option>
            <option value="gt500k">&gt; 50万</option>
          </select>
          <input
            type="date"
            className="field w-[134px]"
            title="按创建日期筛选"
            value={createdFilter}
            onChange={(e) => { setCreatedFilter(e.target.value); setPageNum(1) }}
          />
          <button className="btn-default h-8 px-2.5 text-[12px]" onClick={resetFilters} title="重置筛选">
            <RotateCcw size={13} />重置
          </button>
        </div>

        {/* Level 1: Campaign Table */}
        {level === 'campaign' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1780px]">
              <thead>
                <tr>
                  <th className="th w-9">
                    <input
                      type="checkbox"
                      className="w-3.5 h-3.5 accent-brand-500"
                      checked={allSelected}
                      onChange={(e) => {
                        const ids = pageRows.map((c) => c.id)
                        setSelected(e.target.checked ? Array.from(new Set([...selected, ...ids])) : selected.filter((id) => !ids.includes(id)))
                      }}
                    />
                  </th>
                  {th('计划名称 / ID', 'name')}
                  <th className="th">投放状态</th>
                  <th className="th">营销目标</th>
                  <th className="th">推广商家</th>
                  <th className="th text-right">日预算</th>
                  {th('累计消耗', 'spend', 'right')}
                  {th('曝光量', 'impressions', 'right')}
                  <th className="th text-right">点击量</th>
                  {th('CTR', 'ctr', 'right')}
                  {th('CPC', 'cpc', 'right')}
                  {th('转化量', 'orders', 'right')}
                  <th className="th text-right">CPA</th>
                  {th('成交金额', 'transactionAmount', 'right')}
                  {th('ROI', 'roi', 'right')}
                  {th('创建时间', 'createdAt', 'right')}
                  <th className="th text-right w-[210px]">操作</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((c) => {
                  const m = c.metrics
                  const merchant = getMerchant(c.merchantId)
                  const ctr = safeDiv(m.clicks, m.impressions)
                  const cpc = safeDiv(m.spend, m.clicks)
                  const cpa = safeDiv(m.spend, m.payments)
                  const roi = safeDiv(m.transactionAmount, m.spend)
                  return (
                    <tr key={c.id} className="hover:bg-[#f9fafb]">
                      <td className="cell">
                        <input
                          type="checkbox"
                          className="w-3.5 h-3.5 accent-brand-500"
                          checked={selected.includes(c.id)}
                          onChange={(e) => setSelected(e.target.checked ? [...selected, c.id] : selected.filter((id) => id !== c.id))}
                        />
                      </td>
                      <td className="cell max-w-[230px]">
                        <button className="font-medium text-ink-900 hover:text-brand-500 truncate block max-w-full text-left" onClick={() => navigate('detail', c.id)}>
                          {c.name}
                        </button>
                        <div className="text-[10px] text-ink-400 num truncate">ID: {c.id}</div>
                      </td>
                      <td className="cell"><StatusTag status={c.status} /></td>
                      <td className="cell">{c.goal}</td>
                      <td className="cell max-w-[150px] truncate" title={merchant?.name}>{merchant?.name ?? '-'}</td>
                      <td className="cell text-right num">
                        <button
                          className="hover:text-brand-500 inline-flex items-center gap-1"
                          onClick={() => { setQuickEdit(c); setEditBudget(c.dailyBudget); setEditTotalBudget(c.totalBudget); setEditBid(c.bidType === 'manual' ? c.bidAmount : c.targetCpa) }}
                          title="快速编辑预算与出价"
                        >
                          {fmtCompact(c.dailyBudget)} <Edit3 size={11} className="text-ink-400" />
                        </button>
                      </td>
                      <td className="cell text-right num font-medium">{fmtMoney(m.spend)}</td>
                      <td className="cell text-right num">{Math.round(m.impressions).toLocaleString('zh-CN')}</td>
                      <td className="cell text-right num">{Math.round(m.clicks).toLocaleString('zh-CN')}</td>
                      <td className="cell text-right num">{fmtPct(ctr)}</td>
                      <td className="cell text-right num">¥{cpc.toFixed(2)}</td>
                      <td className="cell text-right num">{Math.round(m.payments).toLocaleString('zh-CN')}</td>
                      <td className="cell text-right num">¥{cpa.toFixed(2)}</td>
                      <td className="cell text-right num text-[#00a870]">{fmtCompact(m.transactionAmount)}</td>
                      <td className={`cell text-right num font-semibold ${roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{roi.toFixed(2)}</td>
                      <td className="cell text-right num text-ink-400">{fmtDate(c.createdAt)}</td>
                      <td className="cell text-right">
                        <div className="flex justify-end gap-1">
                          <button className="btn-text h-6 px-1.5 text-[11px]" onClick={() => navigate('detail', c.id)}>详情</button>
                          <button className="btn-text h-6 px-1.5 text-[11px]" title="查看数据报表" onClick={() => navigate('reports')}><BarChart3 size={12} /></button>
                          {c.status === 'rejected' ? (
                            <button className="btn-text h-6 px-1.5 text-[11px]" onClick={() => { resubmitCampaign(c.id); showToast('已重新提交审核') }}><RefreshCw size={12} />重提</button>
                          ) : c.status === 'active' ? (
                            <button className="btn-text h-6 px-1.5 text-[11px]" onClick={() => { changeStatus(c.id, 'paused'); showToast(`「${c.name}」已暂停`) }}>暂停</button>
                          ) : (
                            <button className="btn-text h-6 px-1.5 text-[11px]" disabled={c.status === 'completed'} onClick={() => { changeStatus(c.id, 'active'); showToast(`「${c.name}」已启动投放`) }}>启动</button>
                          )}
                          <button className="btn-text h-6 px-1.5 text-[11px]" title="复制计划" onClick={() => { duplicateCampaign(c.id); showToast('已复制生成新计划（暂停状态）') }}><Copy size={12} /></button>
                          <button
                            className="btn-text h-6 px-1.5 text-[11px] text-[#f53f3f]"
                            title="删除计划"
                            onClick={() => askConfirm({
                              title: '删除推广计划',
                              message: `确认删除「${c.name}」？该计划将停止投放，历史消耗与财务流水仍完整保留。`,
                              danger: true, confirmText: '确认删除',
                              onConfirm: () => { deleteCampaign(c.id); showToast('计划已删除') },
                            })}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!pageRows.length && <EmptyState text="没有符合筛选条件的广告计划" sub="请重置筛选条件，或新建一条推广计划" />}
          </div>
        )}

        {/* Level 2: AdGroup Table */}
        {level === 'adgroup' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px]">
              <thead>
                <tr>
                  <th className="th">广告组名称</th>
                  <th className="th">所属计划</th>
                  <th className="th">状态</th>
                  <th className="th">推广对象</th>
                  <th className="th">出价策略</th>
                  <th className="th">定向摘要</th>
                  <th className="th text-right">累计消耗</th>
                  <th className="th text-right">转化量</th>
                  <th className="th text-right">CPA</th>
                  <th className="th text-right">ROI</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((c) => {
                  const m = c.metrics
                  const cpa = safeDiv(m.spend, m.payments)
                  const roi = safeDiv(m.transactionAmount, m.spend)
                  return (
                    <tr key={c.id} className="hover:bg-[#f9fafb] cursor-pointer" onClick={() => navigate('detail', c.id)}>
                      <td className="cell font-medium text-ink-900">{c.adGroupName || `${c.industry}默认广告组`}</td>
                      <td className="cell max-w-[180px] truncate text-brand-500">{c.name}</td>
                      <td className="cell"><StatusTag status={c.status} /></td>
                      <td className="cell">{c.promotionObject ?? '团购套餐'}</td>
                      <td className="cell">{c.bidType === 'auto' ? `自动 · 目标CPA ¥${c.targetCpa}` : `手动 · ¥${c.bidAmount}/点击`}</td>
                      <td className="cell max-w-[200px] truncate text-ink-500">
                        {c.targeting.ageMin}-{c.targeting.ageMax}岁 · {c.targeting.gender} · 半径{c.targeting.radiusKm}km
                      </td>
                      <td className="cell text-right num">{fmtMoney(m.spend)}</td>
                      <td className="cell text-right num">{Math.round(m.payments).toLocaleString('zh-CN')}</td>
                      <td className="cell text-right num">¥{cpa.toFixed(2)}</td>
                      <td className={`cell text-right num font-semibold ${roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{roi.toFixed(2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!pageRows.length && <EmptyState text="暂无广告组数据" />}
          </div>
        )}

        {/* Level 3: Creative Table */}
        {level === 'creative' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px]">
              <thead>
                <tr>
                  <th className="th">创意素材</th>
                  <th className="th">类型</th>
                  <th className="th">广告标题 / CTA</th>
                  <th className="th">所属计划</th>
                  <th className="th text-right">质量分</th>
                  <th className="th text-right">分摊曝光</th>
                  <th className="th text-right">分摊点击</th>
                  <th className="th text-right">CTR</th>
                  <th className="th text-right">分摊消耗</th>
                </tr>
              </thead>
              <tbody>
                {creativeRows.slice(0, 40).map((row) => {
                  const m = row.campaign.metrics
                  const imp = m.impressions * row.share
                  const clk = m.clicks * row.share
                  const sp = m.spend * row.share
                  return (
                    <tr key={row.key} className="hover:bg-[#f9fafb] cursor-pointer" onClick={() => navigate('detail', row.campaign.id)}>
                      <td className="cell font-medium text-ink-900">{row.creativeName}</td>
                      <td className="cell"><span className="tag bg-[#f2f3f5] text-ink-600">{row.type}</span></td>
                      <td className="cell max-w-[240px] truncate">
                        {row.campaign.adCopy?.title ?? row.campaign.name}
                        <span className="ml-2 tag bg-brand-50 text-brand-500">{row.campaign.adCopy?.cta ?? '立即抢购'}</span>
                      </td>
                      <td className="cell max-w-[180px] truncate text-brand-500">{row.campaign.name}</td>
                      <td className="cell text-right num">{(row.quality * 100).toFixed(0)}</td>
                      <td className="cell text-right num">{Math.round(imp).toLocaleString('zh-CN')}</td>
                      <td className="cell text-right num">{Math.round(clk).toLocaleString('zh-CN')}</td>
                      <td className="cell text-right num">{fmtPct(safeDiv(clk, imp))}</td>
                      <td className="cell text-right num">{fmtMoney(sp)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!creativeRows.length && <EmptyState text="暂无广告创意数据" />}
          </div>
        )}

        {/* Pagination */}
        {level !== 'creative' && (
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-line text-[12px] text-ink-500">
            <span>共 {rows.length} 条 · 第 {current} / {totalPages} 页</span>
            <div className="flex items-center gap-2">
              <button className="btn-default h-7 px-2" disabled={current <= 1} onClick={() => setPageNum(current - 1)}><ChevronLeft size={14} /></button>
              <span className="num">{current}</span>
              <button className="btn-default h-7 px-2" disabled={current >= totalPages} onClick={() => setPageNum(current + 1)}><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </Panel>

      {/* Quick Budget & Bid Edit Modal */}
      <Modal
        open={!!quickEdit}
        title={`快速编辑 · ${quickEdit?.name ?? ''}`}
        onClose={() => setQuickEdit(null)}
        width={460}
        footer={
          <>
            <button className="btn-default" onClick={() => setQuickEdit(null)}>取消</button>
            <button
              className="btn-primary"
              onClick={() => {
                if (!quickEdit) return
                if (editBudget <= 0 || editTotalBudget < editBudget) {
                  showToast('请确保日预算大于 0 且总预算不小于日预算', 'error')
                  return
                }
                updateCampaign(quickEdit.id, {
                  dailyBudget: editBudget,
                  totalBudget: editTotalBudget,
                  ...(quickEdit.bidType === 'manual' ? { bidAmount: editBid } : { targetCpa: editBid }),
                })
                showToast('预算与出价已更新，下一模拟小时生效')
                setQuickEdit(null)
              }}
            >
              保存修改
            </button>
          </>
        }
      >
        {quickEdit && (
          <div className="space-y-4">
            <Field label="日预算（元）" required>
              <input type="number" min={100} step={1000} className="field" value={editBudget} onChange={(e) => setEditBudget(Number(e.target.value))} />
            </Field>
            <Field label="总预算（元）" required>
              <input type="number" min={editBudget} step={10000} className="field" value={editTotalBudget} onChange={(e) => setEditTotalBudget(Number(e.target.value))} />
            </Field>
            <Field label={quickEdit.bidType === 'manual' ? '手动点击出价（元）' : '目标转化成本 CPA（元）'} required>
              <input type="number" min={0.1} step={quickEdit.bidType === 'manual' ? 0.1 : 5} className="field" value={editBid} onChange={(e) => setEditBid(Number(e.target.value))} />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  )
}
