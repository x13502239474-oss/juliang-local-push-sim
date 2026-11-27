import { useMemo, useState } from 'react'
import { Lightbulb, Check, X, AlertTriangle, RefreshCw, ArrowRight, CheckCheck } from 'lucide-react'
import type { Suggestion } from '@/types'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { Panel, EmptyState, Segmented } from '@/components/ui'
import { fmtMoney, fmtTime, safeDiv } from '@/utils/format'
import { getMerchant } from '@/data/merchants'

const SEVERITY: Record<Suggestion['severity'], { label: string; cls: string }> = {
  high: { label: '高优先级', cls: 'bg-[#fff1f0] text-[#f53f3f]' },
  medium: { label: '中优先级', cls: 'bg-[#fff7e8] text-[#d46b08]' },
  low: { label: '低优先级', cls: 'bg-brand-50 text-brand-500' },
}

function describePatch(sg: Suggestion): string {
  const p = sg.patch
  const parts: string[] = []
  if (p.bidAmount !== undefined) parts.push(`点击出价调整为 ¥${p.bidAmount}`)
  if (p.dailyBudget !== undefined) parts.push(`日预算调整为 ${fmtMoney(p.dailyBudget)}`)
  if (p.targetCpa !== undefined) parts.push(`目标转化成本调整为 ¥${p.targetCpa}`)
  if (p.status) parts.push(`计划状态改为「${p.status === 'paused' ? '暂停' : p.status === 'active' ? '投放中' : p.status}」`)
  if (p.bidType) parts.push(`出价方式改为${p.bidType === 'manual' ? '手动' : '智能'}`)
  if (!parts.length) parts.push('建议人工检查并更换素材、调整人群定向')
  return parts.join('；')
}

export default function Optimization() {
  const suggestions = useSimStore((s) => s.suggestions)
  const campaigns = useSimStore((s) => s.campaigns)
  const handleSuggestion = useSimStore((s) => s.handleSuggestion)
  const refreshSuggestions = useSimStore((s) => s.refreshSuggestions)
  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)
  const [tab, setTab] = useState<'pending' | 'accepted' | 'rejected'>('pending')

  const counts = {
    pending: suggestions.filter((s) => s.status === 'pending').length,
    accepted: suggestions.filter((s) => s.status === 'accepted').length,
    rejected: suggestions.filter((s) => s.status === 'rejected').length,
  }

  const list = useMemo(
    () => suggestions.filter((s) => s.status === tab).slice().reverse(),
    [suggestions, tab],
  )

  const acceptAll = () => {
    if (!counts.pending) return
    askConfirm({
      title: '一键采纳全部建议',
      message: `将自动应用 ${counts.pending} 条优化建议，包括出价、预算调整与暂停低 ROI 计划。调整会立即影响后续投放结果。`,
      confirmText: '确认采纳',
      onConfirm: () => {
        suggestions.filter((s) => s.status === 'pending').forEach((s) => handleSuggestion(s.id, true))
        showToast(`已应用 ${counts.pending} 条优化建议`)
      },
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold text-ink-900">优化中心</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">基于真实模拟数据生成投放诊断与调整建议</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-default" onClick={() => { refreshSuggestions(); showToast('已根据最新数据刷新建议', 'info') }}><RefreshCw size={14} />刷新建议</button>
          <button className="btn-primary" disabled={!counts.pending} onClick={acceptAll}><CheckCheck size={14} />一键采纳全部</button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Panel title="待处理建议" bodyClass="py-4"><div className="text-[26px] font-semibold num text-[#d46b08]">{counts.pending}</div><div className="text-[11px] text-ink-400 mt-1">需要尽快处理的投放问题</div></Panel>
        <Panel title="已采纳建议" bodyClass="py-4"><div className="text-[26px] font-semibold num text-[#00a870]">{counts.accepted}</div><div className="text-[11px] text-ink-400 mt-1">已应用到计划的调整</div></Panel>
        <Panel title="已忽略建议" bodyClass="py-4"><div className="text-[26px] font-semibold num text-ink-500">{counts.rejected}</div><div className="text-[11px] text-ink-400 mt-1">主动跳过的不推荐项</div></Panel>
      </div>

      <Panel bodyClass="p-0">
        <div className="px-4 py-3 border-b border-line">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { label: `待处理 (${counts.pending})`, value: 'pending' as const },
              { label: `已采纳 (${counts.accepted})`, value: 'accepted' as const },
              { label: `已忽略 (${counts.rejected})`, value: 'rejected' as const },
            ]}
          />
        </div>
        <div className="divide-y divide-line">
          {list.map((sg) => {
            const campaign = campaigns.find((c) => c.id === sg.campaignId)
            const merchant = campaign ? getMerchant(campaign.merchantId) : undefined
            const roi = campaign ? safeDiv(campaign.metrics.transactionAmount, campaign.metrics.spend) : 0
            return (
              <div key={sg.id} className="px-4 py-4 hover:bg-[#fcfcfd]">
                <div className="flex items-start gap-3">
                  <div className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${SEVERITY[sg.severity].cls}`}>
                    {sg.severity === 'high' ? <AlertTriangle size={16} /> : <Lightbulb size={16} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`tag ${SEVERITY[sg.severity].cls}`}>{SEVERITY[sg.severity].label}</span>
                      <span className="text-[14px] font-semibold text-ink-900">{sg.title}</span>
                      <span className="text-[11px] text-ink-400 num">{fmtTime(sg.createdAt)}</span>
                    </div>
                    <button className="text-[12px] text-brand-500 mt-1.5 hover:underline" onClick={() => campaign && navigate('detail', campaign.id)}>
                      {campaign?.name ?? '已删除计划'} · {merchant?.name ?? ''} · 累计 ROI {roi.toFixed(2)}
                    </button>
                    <p className="text-[12px] text-ink-500 leading-6 mt-2">{sg.detail}</p>
                    <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#f7f8fa] text-[11px] text-ink-700">
                      <ArrowRight size={12} className="text-brand-500" />
                      建议动作：{describePatch(sg)}
                    </div>
                  </div>
                  {sg.status === 'pending' && (
                    <div className="flex flex-col gap-2 shrink-0">
                      <button className="btn-primary h-7" onClick={() => { handleSuggestion(sg.id, true); showToast('建议已采纳并应用到计划') }}><Check size={13} />采纳</button>
                      <button className="btn-default h-7" onClick={() => { handleSuggestion(sg.id, false); showToast('已忽略该建议', 'info') }}><X size={13} />忽略</button>
                    </div>
                  )}
                  {sg.status !== 'pending' && (
                    <span className={`tag shrink-0 ${sg.status === 'accepted' ? 'bg-[#e8ffea] text-[#00a870]' : 'bg-[#f2f3f5] text-ink-500'}`}>
                      {sg.status === 'accepted' ? '已采纳' : '已忽略'}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
          {!list.length && (
            <EmptyState
              text={tab === 'pending' ? '当前没有待处理建议' : tab === 'accepted' ? '还没有采纳过建议' : '还没有忽略过建议'}
              sub="建议会根据计划的实际消耗、点击率、转化率和 ROI 自动生成"
            />
          )}
        </div>
      </Panel>

      <Panel title="诊断规则说明">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-[12px] text-ink-500 leading-6">
          <div>点击率低于 1.4% → 建议更换素材</div>
          <div>CPC 高于行业基准 1.55 倍 → 建议下调出价</div>
          <div>点击→下单转化率低于行业均值一半 → 建议优化人群或商品</div>
          <div>ROI 低于 2.2 且消耗超过 ¥8,000 → 建议暂停计划</div>
          <div>当日预算消耗过快 → 建议下调预算或改为高峰分配</div>
          <div>全国投放表现优秀 → 建议聚焦高潜城市并提高预算</div>
        </div>
        <p className="text-[11px] text-ink-400 mt-3">建议由引擎根据真实模拟指标计算，采纳后会直接修改计划参数并影响后续竞价与转化结果。</p>
      </Panel>
    </div>
  )
}
