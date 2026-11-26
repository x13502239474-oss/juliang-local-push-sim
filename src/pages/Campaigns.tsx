import { useMemo, useState } from 'react'
import { Search, Plus, Copy, Pause, Play, Trash2, ChevronLeft, ChevronRight, ArrowUpDown, Filter } from 'lucide-react'
import type { Campaign, CampaignStatus } from '@/types'
import { INDUSTRIES } from '@/types'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { Panel, StatusTag, EmptyState } from '@/components/ui'
import { getMerchant } from '@/data/merchants'
import { fmtCompact, fmtMoney, safeDiv } from '@/utils/format'

type SortKey = 'name' | 'spend' | 'transactionAmount' | 'roi' | 'ctr' | 'cpc' | 'orders' | 'impressions'

const PAGE_SIZE = 10

export default function Campaigns() {
  const campaigns = useSimStore((s) => s.campaigns)
  const changeStatus = useSimStore((s) => s.changeStatus)
  const deleteCampaign = useSimStore((s) => s.deleteCampaign)
  const duplicateCampaign = useSimStore((s) => s.duplicateCampaign)
  const batchStatus = useSimStore((s) => s.batchStatus)
  const batchDelete = useSimStore((s) => s.batchDelete)
  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | CampaignStatus>('all')
  const [industry, setIndustry] = useState('all')
  const [sortKey, setSortKey] = useState<SortKey>('spend')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [selected, setSelected] = useState<string[]>([])
  const [pageNum, setPageNum] = useState(1)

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
        default: return 0
      }
    }
    const q = search.trim().toLowerCase()
    return campaigns
      .filter((c) => c.status !== 'deleted')
      .filter((c) => status === 'all' || c.status === status)
      .filter((c) => industry === 'all' || c.industry === industry)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (getMerchant(c.merchantId)?.name ?? '').toLowerCase().includes(q))
      .sort((a, b) => {
        if (sortKey === 'name') {
          const r = a.name.localeCompare(b.name, 'zh-CN')
          return sortDir === 'asc' ? r : -r
        }
        const diff = metric(a, sortKey) - metric(b, sortKey)
        return sortDir === 'asc' ? diff : -diff
      })
  }, [campaigns, search, status, industry, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(pageNum, totalPages)
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const allSelected = pageRows.length > 0 && pageRows.every((c) => selected.includes(c.id))

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold text-ink-900">推广管理</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">共 {campaigns.filter((c) => c.status !== 'deleted').length} 个计划 · 投放中 {campaigns.filter((c) => c.status === 'active').length} 个</p>
        </div>
        <button className="btn-primary" onClick={() => navigate('create')}><Plus size={15} />新建计划</button>
      </div>

      <Panel bodyClass="p-0">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-line flex-wrap">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-2 text-ink-400" />
            <input
              className="field w-[240px] pl-8"
              placeholder="搜索计划名称 / 推广商家"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPageNum(1) }}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter size={14} className="text-ink-400" />
            <select className="field w-[112px]" value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPageNum(1) }}>
              <option value="all">全部状态</option>
              <option value="active">投放中</option>
              <option value="paused">已暂停</option>
              <option value="completed">已结束</option>
            </select>
            <select className="field w-[124px]" value={industry} onChange={(e) => { setIndustry(e.target.value); setPageNum(1) }}>
              <option value="all">全部行业</option>
              {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
          <div className="ml-auto flex items-center gap-2 text-[12px] text-ink-500">
            {selected.length > 0 && (
              <>
                <span className="text-brand-500">已选 {selected.length} 项</span>
                <button className="btn-default h-7" onClick={() => { batchStatus(selected, 'active'); showToast(`已恢复 ${selected.length} 个计划`); setSelected([]) }}><Play size={13} />批量启用</button>
                <button className="btn-default h-7" onClick={() => { batchStatus(selected, 'paused'); showToast(`已暂停 ${selected.length} 个计划`); setSelected([]) }}><Pause size={13} />批量暂停</button>
                <button className="btn-danger h-7" onClick={() => askConfirm({
                  title: '批量删除计划', message: `确认删除已选中的 ${selected.length} 个计划？历史消耗与流水记录仍可在财务中心查询。`,
                  danger: true, confirmText: '确认删除',
                  onConfirm: () => { batchDelete(selected); showToast(`已删除 ${selected.length} 个计划`); setSelected([]) },
                })}><Trash2 size={13} />批量删除</button>
              </>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1680px]">
            <thead><tr>
              <th className="th w-9"><input type="checkbox" className="w-3.5 h-3.5 accent-brand-500" checked={allSelected} onChange={(e) => {
                const ids = pageRows.map((c) => c.id)
                setSelected(e.target.checked ? Array.from(new Set([...selected, ...ids])) : selected.filter((id) => !ids.includes(id)))
              }} /></th>
              {th('计划名称', 'name')}
              <th className="th">推广商家</th><th className="th">行业</th><th className="th">推广地区</th><th className="th">状态</th>
              <th className="th text-right">日预算</th>
              {th('已消耗', 'spend', 'right')}
              {th('展示量', 'impressions', 'right')}
              {th('点击量', undefined, 'right')}
              {th('点击率', 'ctr', 'right')}
              {th('平均点击成本', 'cpc', 'right')}
              {th('转化量', 'orders', 'right')}
              <th className="th text-right">转化成本</th>
              {th('成交金额', 'transactionAmount', 'right')}
              {th('ROI', 'roi', 'right')}
              <th className="th text-right w-[150px]">操作</th>
            </tr></thead>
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
                    <td className="cell"><input type="checkbox" className="w-3.5 h-3.5 accent-brand-500" checked={selected.includes(c.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, c.id] : selected.filter((id) => id !== c.id))} /></td>
                    <td className="cell font-medium text-ink-900 max-w-[200px] truncate">
                      <button className="hover:text-brand-500" onClick={() => navigate('detail', c.id)}>{c.name}</button>
                    </td>
                    <td className="cell max-w-[170px] truncate" title={merchant?.name}>{merchant?.name ?? '-'}</td>
                    <td className="cell">{c.industry}</td>
                    <td className="cell max-w-[130px] truncate">{c.regionMode === 'nationwide' ? '全国' : c.regions.join('、').replace(/\//g, ' · ')}</td>
                    <td className="cell"><StatusTag status={c.status} /></td>
                    <td className="cell text-right num">{fmtCompact(c.dailyBudget)}</td>
                    <td className="cell text-right num font-medium">{fmtMoney(m.spend)}</td>
                    <td className="cell text-right num">{Math.round(m.impressions).toLocaleString('zh-CN')}</td>
                    <td className="cell text-right num">{Math.round(m.clicks).toLocaleString('zh-CN')}</td>
                    <td className="cell text-right num">{(ctr * 100).toFixed(2)}%</td>
                    <td className="cell text-right num">¥{cpc.toFixed(2)}</td>
                    <td className="cell text-right num">{Math.round(m.payments).toLocaleString('zh-CN')}</td>
                    <td className="cell text-right num">¥{cpa.toFixed(2)}</td>
                    <td className="cell text-right num text-[#00a870]">{fmtCompact(m.transactionAmount)}</td>
                    <td className={`cell text-right num font-semibold ${roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]'}`}>{roi.toFixed(2)}</td>
                    <td className="cell text-right">
                      <div className="flex justify-end gap-1">
                        <button className="btn-text h-6 px-1.5 text-[11px]" onClick={() => navigate('detail', c.id)}>详情</button>
                        {c.status === 'active' ? (
                          <button className="btn-text h-6 px-1.5 text-[11px]" onClick={() => { changeStatus(c.id, 'paused'); showToast('计划已暂停') }}>暂停</button>
                        ) : (
                          <button className="btn-text h-6 px-1.5 text-[11px]" disabled={c.status === 'completed'} onClick={() => { changeStatus(c.id, 'active'); showToast('计划已恢复投放') }}>启用</button>
                        )}
                        <button className="btn-text h-6 px-1.5 text-[11px]" title="复制计划" onClick={() => { duplicateCampaign(c.id); showToast('已复制为新计划（暂停状态）') }}><Copy size={13} /></button>
                        <button className="btn-text h-6 px-1.5 text-[11px] text-[#f53f3f]" title="删除计划" onClick={() => askConfirm({
                          title: '删除推广计划', message: `确认删除「${c.name}」？该计划将不再产生消耗，历史流水仍可在财务中心查询。`,
                          danger: true, confirmText: '确认删除', onConfirm: () => { deleteCampaign(c.id); showToast('计划已删除') },
                        })}><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!pageRows.length && <EmptyState text="没有符合条件的计划" sub="调整筛选条件，或新建一条推广计划" />}
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-line text-[12px] text-ink-500">
          <span>共 {rows.length} 条 · 第 {current} / {totalPages} 页</span>
          <div className="flex items-center gap-2">
            <button className="btn-default h-7 px-2" disabled={current <= 1} onClick={() => setPageNum(current - 1)}><ChevronLeft size={14} /></button>
            <span className="num">{current}</span>
            <button className="btn-default h-7 px-2" disabled={current >= totalPages} onClick={() => setPageNum(current + 1)}><ChevronRight size={14} /></button>
          </div>
        </div>
      </Panel>
    </div>
  )
}
