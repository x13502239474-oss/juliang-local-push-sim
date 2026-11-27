import { useMemo, useState } from 'react'
import { Pause, Play, Copy, Trash2, Edit3, ArrowLeft, TrendingUp } from 'lucide-react'
import type { Campaign } from '@/types'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { Panel, StatusTag, Modal, Field, EmptyState, RadioCards, CheckBox } from '@/components/ui'
import { Breadcrumb } from '@/components/layout'
import { Funnel, TrendChart } from '@/components/charts'
import { getMerchant } from '@/data/merchants'
import { getCreative } from '@/data/creatives'
import { suggestBidRange } from '@/engine/simulation'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtMoney, fmtTime, safeDiv } from '@/utils/format'

export default function CampaignDetail() {
  const detailId = useUiStore((s) => s.detailId)
  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)
  const campaigns = useSimStore((s) => s.campaigns)
  const dailyMetrics = useSimStore((s) => s.dailyCampaignMetrics)
  const logs = useSimStore((s) => s.logs)
  const changeStatus = useSimStore((s) => s.changeStatus)
  const duplicateCampaign = useSimStore((s) => s.duplicateCampaign)
  const deleteCampaign = useSimStore((s) => s.deleteCampaign)
  const updateCampaign = useSimStore((s) => s.updateCampaign)
  const lastTick = useSimStore((s) => s.lastTick)

  const campaign = campaigns.find((c) => c.id === detailId)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<Partial<Campaign>>({})

  const history = useMemo(
    () => dailyMetrics.filter((m) => m.campaignId === detailId).sort((a, b) => a.date.localeCompare(b.date)),
    [dailyMetrics, detailId],
  )

  if (!campaign) {
    return (
      <div className="panel">
        <EmptyState text="计划不存在或已被删除" sub="返回推广管理列表查看其他计划" />
        <div className="text-center pb-6"><button className="btn-primary" onClick={() => navigate('campaigns')}>返回推广管理</button></div>
      </div>
    )
  }

  const m = campaign.metrics
  const merchant = getMerchant(campaign.merchantId)
  const roi = safeDiv(m.transactionAmount, m.spend)
  const ctr = safeDiv(m.clicks, m.impressions)
  const cpc = safeDiv(m.spend, m.clicks)
  const cpa = safeDiv(m.spend, m.payments)
  const today = dateKey(lastTick)
  const todaySpent = dailyMetrics.filter((x) => x.campaignId === campaign.id && x.date === today).reduce((s, x) => s + x.spend, 0)
  const totalProgress = Math.min(100, (m.spend / campaign.totalBudget) * 100)
  const dailyProgress = Math.min(100, (todaySpent / campaign.dailyBudget) * 100)
  const campaignLogs = logs.filter((l) => l.campaignId === campaign.id).slice(-12).reverse()

  const openEdit = () => {
    setForm({
      dailyBudget: campaign.dailyBudget,
      totalBudget: campaign.totalBudget,
      bidType: campaign.bidType,
      bidAmount: campaign.bidAmount,
      targetCpa: campaign.targetCpa,
      budgetMode: campaign.budgetMode,
      targeting: { ...campaign.targeting },
      creativeIds: [...campaign.creativeIds],
      endDate: campaign.endDate,
    })
    setEditing(true)
  }

  const saveEdit = () => {
    if (form.targeting && form.targeting.activeHours.length === 0) {
      showToast('请至少选择 1 个投放时段，否则计划将无法投放', 'error')
      return
    }
    if ((form.dailyBudget ?? 1) <= 0 || (form.totalBudget ?? 1) < (form.dailyBudget ?? 1)) {
      showToast('请确保日预算大于 0 且总预算不小于日预算', 'error')
      return
    }
    const clean: Partial<Campaign> = {}
    for (const [k, v] of Object.entries(form)) {
      if (v !== undefined) (clean as Record<string, unknown>)[k] = v
    }
    updateCampaign(campaign.id, clean)
    setEditing(false)
    showToast('计划设置已更新，后续投放将按新参数执行')
  }

  const range = suggestBidRange(campaign.industry, campaign.regions[0]?.split('/')[1])

  const metricCards = [
    { label: '累计消耗', value: fmtMoney(m.spend), sub: `今日 ${fmtCompact(todaySpent)}`, tone: 'text-[#f53f3f]' },
    { label: '成交金额', value: fmtMoney(m.transactionAmount), sub: `为商家创造 GMV`, tone: 'text-[#00a870]' },
    { label: '综合 ROI', value: roi.toFixed(2), sub: `盈亏平衡约 3.2`, tone: roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]' },
    { label: '展示量', value: Math.round(m.impressions).toLocaleString('zh-CN'), sub: '广告曝光次数', tone: 'text-ink-900' },
    { label: '点击量', value: Math.round(m.clicks).toLocaleString('zh-CN'), sub: `点击率 ${(ctr * 100).toFixed(2)}%`, tone: 'text-ink-900' },
    { label: '点击成本', value: `¥${cpc.toFixed(2)}`, sub: '广告消耗 ÷ 点击量', tone: 'text-ink-900' },
    { label: '支付订单', value: Math.round(m.payments).toLocaleString('zh-CN'), sub: `转化成本 ¥${cpa.toFixed(2)}`, tone: 'text-ink-900' },
    { label: '核销订单', value: Math.round(m.fulfillments).toLocaleString('zh-CN'), sub: '实际到店核销', tone: 'text-ink-900' },
  ]

  const trendData = history.map((h) => ({
    label: h.date.slice(5),
    消耗: h.spend,
    成交: h.transactionAmount,
    ROI: safeDiv(h.transactionAmount, h.spend),
  }))

  return (
    <div className="space-y-3">
      <Breadcrumb items={[
        { label: '推广管理', onClick: () => navigate('campaigns') },
        { label: campaign.name },
      ]} />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button className="p-1.5 text-ink-500 hover:text-brand-500 rounded border border-line" onClick={() => navigate('campaigns')} title="返回"><ArrowLeft size={16} /></button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[19px] font-semibold text-ink-900">{campaign.name}</h1>
              <StatusTag status={campaign.status} />
            </div>
            <p className="text-[12px] text-ink-500 mt-0.5">
              {merchant?.name} · {campaign.industry} · {campaign.regionMode === 'nationwide' ? '全国' : campaign.regions.join('、').replace(/\//g, ' · ')}
              <span className="ml-2">创建于 {fmtTime(campaign.createdAt)}</span>
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-default" onClick={openEdit}><Edit3 size={14} />编辑计划</button>
          {campaign.status === 'active' ? (
            <button className="btn-default" onClick={() => { changeStatus(campaign.id, 'paused'); showToast('计划已暂停') }}><Pause size={14} />暂停</button>
          ) : campaign.status !== 'completed' ? (
            <button className="btn-default" onClick={() => { changeStatus(campaign.id, 'active'); showToast('计划已恢复') }}><Play size={14} />恢复投放</button>
          ) : null}
          <button className="btn-default" onClick={() => { duplicateCampaign(campaign.id); showToast('已复制为新计划') }}><Copy size={14} />复制</button>
          <button className="btn-danger" onClick={() => askConfirm({
            title: '删除推广计划', message: `确认删除「${campaign.name}」？历史流水与报表数据仍会保留。`,
            danger: true, confirmText: '确认删除', onConfirm: () => { deleteCampaign(campaign.id); navigate('campaigns'); showToast('计划已删除') },
          })}><Trash2 size={14} />删除</button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {metricCards.map((c) => (
          <div key={c.label} className="panel px-4 py-3">
            <div className="text-[12px] text-ink-500">{c.label}</div>
            <div className={`text-[20px] font-semibold num mt-0.5 ${c.tone}`}>{c.value}</div>
            <div className="text-[11px] text-ink-400 mt-0.5 num">{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[320px_1fr] gap-3">
        <div className="space-y-3">
          <Panel title="预算执行">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="text-ink-500">总预算进度</span>
                  <span className="num text-ink-900">{fmtCompact(m.spend)} / {fmtCompact(campaign.totalBudget)} ({totalProgress.toFixed(1)}%)</span>
                </div>
                <div className="h-2 rounded-full bg-[#f2f3f5] overflow-hidden"><div className="h-full bg-brand-500 rounded-full" style={{ width: `${totalProgress}%` }} /></div>
              </div>
              <div>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="text-ink-500">今日预算进度</span>
                  <span className="num text-ink-900">{fmtCompact(todaySpent)} / {fmtCompact(campaign.dailyBudget)} ({dailyProgress.toFixed(1)}%)</span>
                </div>
                <div className="h-2 rounded-full bg-[#f2f3f5] overflow-hidden"><div className="h-full bg-[#00b42a] rounded-full" style={{ width: `${dailyProgress}%` }} /></div>
              </div>
              <div className="pt-2 border-t border-line text-[11px] text-ink-500 space-y-1.5">
                <div className="flex justify-between"><span>日预算</span><span className="num text-ink-900">{fmtMoney(campaign.dailyBudget)}</span></div>
                <div className="flex justify-between"><span>总预算</span><span className="num text-ink-900">{fmtMoney(campaign.totalBudget)}</span></div>
                <div className="flex justify-between"><span>分配方式</span><span>{campaign.budgetMode === 'peak' ? '高峰集中' : '全天均匀'}</span></div>
                <div className="flex justify-between"><span>出价方式</span><span>{campaign.bidType === 'auto' ? '智能出价' : '手动出价'}</span></div>
                <div className="flex justify-between"><span>{campaign.bidType === 'auto' ? '目标转化成本' : '点击出价'}</span><span className="num">{campaign.bidType === 'auto' ? `¥${campaign.targetCpa}` : `¥${campaign.bidAmount}`}</span></div>
              </div>
            </div>
          </Panel>

          <Panel title="投放参数">
            <div className="space-y-2.5 text-[12px]">
              <div className="flex justify-between"><span className="text-ink-500">推广目标</span><span>{campaign.goal}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">投放日期</span><span className="num">{campaign.startDate} ~ {campaign.endDate}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">年龄</span><span className="num">{campaign.targeting.ageMin}-{campaign.targeting.ageMax} 岁</span></div>
              <div className="flex justify-between"><span className="text-ink-500">性别 / 消费力</span><span>{campaign.targeting.gender} / {campaign.targeting.consumption}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">兴趣标签</span><span className="max-w-[170px] truncate text-right">{campaign.targeting.interests.join('、') || '不限'}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">投放时段</span><span className="num">{campaign.targeting.activeHours.length} 小时/天</span></div>
              <div className="flex justify-between"><span className="text-ink-500">素材</span><span>{campaign.creativeIds.length} 个</span></div>
            </div>
            <div className="mt-3 pt-3 border-t border-line flex flex-wrap gap-1.5">
              {campaign.creativeIds.map((id) => {
                const c = getCreative(id)
                return c ? <span key={id} className="tag bg-[#f2f3f5] text-ink-500">{c.name}</span> : null
              })}
            </div>
          </Panel>
        </div>

        <div className="space-y-3">
          <Panel title="历史走势" extra={<TrendingUp size={14} className="text-ink-400" />}>
            {history.length ? (
              <TrendChart
                data={trendData}
                series={[
                  { key: '消耗', name: '广告消耗', color: '#f53f3f', type: 'area' },
                  { key: '成交', name: '成交金额', color: '#00a870', type: 'area' },
                ]}
                height={220}
              />
            ) : <EmptyState text="暂无历史数据" sub="启动投放引擎并按小时推进后生成走势" />}
          </Panel>

          <Panel title="转化漏斗">
            <Funnel steps={[
              { label: '展示', value: m.impressions, color: '#3370ff' },
              { label: '点击', value: m.clicks, color: '#00b42a' },
              { label: '咨询', value: m.consultations, color: '#ff7d00' },
              { label: '下单', value: m.orders, color: '#f53f3f' },
              { label: '支付', value: m.payments, color: '#722ed1' },
              { label: '核销', value: m.fulfillments, color: '#14c9c9' },
            ]} />
          </Panel>

          <Panel title="操作记录" bodyClass="p-0">
            {campaignLogs.length ? (
              <div className="divide-y divide-line max-h-[200px] overflow-auto">
                {campaignLogs.map((l) => (
                  <div key={l.id} className="px-4 py-2 flex items-center justify-between">
                    <div><span className="text-[12px] font-medium text-ink-700">{l.action}</span><span className="text-[11px] text-ink-500 ml-2">{l.detail}</span></div>
                    <span className="text-[10px] text-ink-400 num shrink-0 ml-3">{fmtTime(l.timestamp)}</span>
                  </div>
                ))}
              </div>
            ) : <EmptyState text="暂无操作记录" />}
          </Panel>
        </div>
      </div>

      <Modal
        open={editing}
        title="编辑推广计划"
        onClose={() => setEditing(false)}
        width={640}
        footer={<>
          <button className="btn-default" onClick={() => setEditing(false)}>取消</button>
          <button className="btn-primary" onClick={saveEdit}>保存修改</button>
        </>}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="日预算">
              <input type="number" min={100} className="field" value={form.dailyBudget ?? 0} onChange={(e) => setForm({ ...form, dailyBudget: Number(e.target.value) })} />
            </Field>
            <Field label="总预算">
              <input type="number" min={100} className="field" value={form.totalBudget ?? 0} onChange={(e) => setForm({ ...form, totalBudget: Number(e.target.value) })} />
            </Field>
          </div>
          <div>
            <label className="label">出价方式</label>
            <RadioCards
              value={form.bidType ?? 'auto'}
              onChange={(v) => setForm({ ...form, bidType: v })}
              options={[{ value: 'auto', label: '智能出价' }, { value: 'manual', label: '手动出价' }]}
              columns={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {form.bidType === 'manual' ? (
              <Field label="点击出价" hint={`建议区间 ¥${range[0]} - ¥${range[1]}`}>
                <input type="number" step={0.1} className="field" value={form.bidAmount ?? 0} onChange={(e) => setForm({ ...form, bidAmount: Number(e.target.value) })} />
              </Field>
            ) : (
              <Field label="目标转化成本">
                <input type="number" className="field" value={form.targetCpa ?? 0} onChange={(e) => setForm({ ...form, targetCpa: Number(e.target.value) })} />
              </Field>
            )}
            <Field label="预算分配">
              <select className="field" value={form.budgetMode} onChange={(e) => setForm({ ...form, budgetMode: e.target.value as Campaign['budgetMode'] })}>
                <option value="uniform">全天均匀分配</option>
                <option value="peak">高峰时段集中</option>
              </select>
            </Field>
          </div>
          <Field label="结束日期">
            <input type="date" className="field w-[200px]" value={form.endDate ?? ''} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </Field>
          <div>
            <label className="label">投放时段</label>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 24 }, (_, h) => {
                const hours = form.targeting?.activeHours ?? []
                const on = hours.includes(h)
                return (
                  <button key={h} onClick={() => setForm({
                    ...form,
                    targeting: { ...(form.targeting as Campaign['targeting']), activeHours: on ? hours.filter((x) => x !== h) : [...hours, h] },
                  })}
                    className={`w-[50px] h-7 rounded text-[11px] num border ${on ? 'bg-brand-500 border-brand-500 text-white' : 'border-line text-ink-500'}`}>
                    {String(h).padStart(2, '0')}
                  </button>
                )
              })}
            </div>
          </div>
          <CheckBox checked={form.targeting?.customAudience ?? false} label="启用自定义人群包" onChange={(v) => setForm({ ...form, targeting: { ...(form.targeting as Campaign['targeting']), customAudience: v } })} />
        </div>
      </Modal>
    </div>
  )
}
