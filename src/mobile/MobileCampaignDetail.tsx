import { useMemo, useState } from 'react'
import { Play, Pause, Edit3, Copy, Trash2 } from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { StatusTag, EmptyState, BottomSheet, Field } from '@/components/ui'
import { Funnel, TrendChart } from '@/components/charts'
import { getMerchant } from '@/data/merchants'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtMoney, fmtPct, safeDiv } from '@/utils/format'

export default function MobileCampaignDetail() {
  const detailId = useUiStore((s) => s.detailId)
  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)

  const campaigns = useSimStore((s) => s.campaigns)
  const dailyMetrics = useSimStore((s) => s.dailyCampaignMetrics)
  const lastTick = useSimStore((s) => s.lastTick)
  const changeStatus = useSimStore((s) => s.changeStatus)
  const updateCampaign = useSimStore((s) => s.updateCampaign)
  const duplicateCampaign = useSimStore((s) => s.duplicateCampaign)
  const deleteCampaign = useSimStore((s) => s.deleteCampaign)

  const campaign = campaigns.find((c) => c.id === detailId)
  const [editOpen, setEditOpen] = useState(false)
  const [dailyBudget, setDailyBudget] = useState(0)
  const [bidVal, setBidVal] = useState(0)

  const history = useMemo(
    () => dailyMetrics.filter((m) => m.campaignId === detailId).sort((a, b) => a.date.localeCompare(b.date)),
    [dailyMetrics, detailId],
  )

  if (!campaign) {
    return (
      <div className="bg-white rounded-xl border border-line p-4">
        <EmptyState text="计划不存在或已被删除" />
        <button className="btn-primary w-full h-10 rounded-xl" onClick={() => navigate('campaigns')}>返回计划列表</button>
      </div>
    )
  }

  const m = campaign.metrics
  const merchant = getMerchant(campaign.merchantId)
  const today = dateKey(lastTick)
  const todaySpent = dailyMetrics.filter((x) => x.campaignId === campaign.id && x.date === today).reduce((s, x) => s + x.spend, 0)
  const roi = safeDiv(m.transactionAmount, m.spend)
  const ctr = safeDiv(m.clicks, m.impressions)
  const cpc = safeDiv(m.spend, m.clicks)
  const cpa = safeDiv(m.spend, m.payments)

  return (
    <div className="space-y-3 pb-4">
      {/* Header Card */}
      <div className="bg-white rounded-xl border border-line p-3.5">
        <div className="text-[15px] font-semibold text-ink-900 leading-5">{campaign.name}</div>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <StatusTag status={campaign.status} />
          <span className="text-[11px] text-ink-500">{merchant?.name} · {campaign.goal}</span>
        </div>
        <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-line">
          <button
            onClick={() => {
              setDailyBudget(campaign.dailyBudget)
              setBidVal(campaign.bidType === 'manual' ? campaign.bidAmount : campaign.targetCpa)
              setEditOpen(true)
            }}
            className="h-9 rounded-lg bg-[#f2f3f5] text-ink-700 text-[12px] flex items-center justify-center gap-1"
          >
            <Edit3 size={12} />编辑
          </button>
          {campaign.status === 'active' ? (
            <button onClick={() => { changeStatus(campaign.id, 'paused'); showToast('已暂停') }} className="h-9 rounded-lg bg-[#fff7e8] text-[#d46b08] text-[12px] flex items-center justify-center gap-1"><Pause size={12} />暂停</button>
          ) : (
            <button disabled={campaign.status === 'completed'} onClick={() => { changeStatus(campaign.id, 'active'); showToast('已启动') }} className="h-9 rounded-lg bg-brand-50 text-brand-500 text-[12px] flex items-center justify-center gap-1 disabled:opacity-40"><Play size={12} />启动</button>
          )}
          <button onClick={() => { duplicateCampaign(campaign.id); showToast('已复制新计划') }} className="h-9 rounded-lg bg-[#f2f3f5] text-ink-700 text-[12px] flex items-center justify-center gap-1"><Copy size={12} />复制</button>
          <button
            onClick={() => askConfirm({
              title: '删除计划？', message: `确认删除「${campaign.name}」？`, danger: true, confirmText: '删除',
              onConfirm: () => { deleteCampaign(campaign.id); navigate('campaigns'); showToast('计划已删除') },
            })}
            className="h-9 rounded-lg bg-[#fff1f0] text-[#f53f3f] text-[12px] flex items-center justify-center gap-1"
          >
            <Trash2 size={12} />删除
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-white rounded-xl border border-line p-3">
          <div className="text-[11px] text-ink-400">累计消耗 / 今日</div>
          <div className="text-[17px] font-bold num text-[#f53f3f] mt-0.5">{fmtCompact(m.spend)}</div>
          <div className="text-[11px] text-ink-400 num">今日 {fmtCompact(todaySpent)}</div>
        </div>
        <div className="bg-white rounded-xl border border-line p-3">
          <div className="text-[11px] text-ink-400">成交金额 / ROI</div>
          <div className="text-[17px] font-bold num text-[#00a870] mt-0.5">{fmtCompact(m.transactionAmount)}</div>
          <div className="text-[11px] text-ink-500 num">ROI {roi.toFixed(2)}</div>
        </div>
        <div className="bg-white rounded-xl border border-line p-3">
          <div className="text-[11px] text-ink-400">CTR / CPC</div>
          <div className="text-[16px] font-bold num text-ink-900 mt-0.5">{fmtPct(ctr)}</div>
          <div className="text-[11px] text-ink-400 num">CPC ¥{cpc.toFixed(2)}</div>
        </div>
        <div className="bg-white rounded-xl border border-line p-3">
          <div className="text-[11px] text-ink-400">转化量 / CPA</div>
          <div className="text-[16px] font-bold num text-ink-900 mt-0.5">{Math.round(m.payments)}</div>
          <div className="text-[11px] text-ink-400 num">CPA ¥{cpa.toFixed(1)}</div>
        </div>
      </div>

      {/* Trend */}
      <div className="bg-white rounded-xl border border-line p-3.5">
        <div className="text-[14px] font-semibold text-ink-900 mb-2">历史走势</div>
        {history.length ? (
          <TrendChart
            data={history.map((h) => ({ label: h.date.slice(5), 消耗: Number(h.spend.toFixed(0)), 成交: Number(h.transactionAmount.toFixed(0)) }))}
            series={[
              { key: '消耗', name: '消耗', color: '#f53f3f', type: 'area' },
              { key: '成交', name: '成交', color: '#00a870', type: 'area' },
            ]}
            height={180}
          />
        ) : <EmptyState text="暂无走势数据" />}
      </div>

      {/* Funnel */}
      <div className="bg-white rounded-xl border border-line p-3.5">
        <div className="text-[14px] font-semibold text-ink-900 mb-2.5">全链路转化漏斗</div>
        <Funnel steps={[
          { label: '展示', value: m.impressions, color: '#3370ff' },
          { label: '点击', value: m.clicks, color: '#00b42a' },
          { label: '咨询', value: m.consultations, color: '#ff7d00' },
          { label: '下单', value: m.orders, color: '#f53f3f' },
          { label: '支付', value: m.payments, color: '#722ed1' },
          { label: '核销', value: m.fulfillments, color: '#14c9c9' },
        ]} />
      </div>

      {/* Edit Bottom Sheet */}
      <BottomSheet
        open={editOpen}
        title="编辑预算与出价"
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <button className="btn-default flex-1 h-10 rounded-xl" onClick={() => setEditOpen(false)}>取消</button>
            <button
              className="btn-primary flex-1 h-10 rounded-xl"
              onClick={() => {
                if (dailyBudget <= 0) { showToast('日预算必须大于 0', 'error'); return }
                updateCampaign(campaign.id, {
                  dailyBudget,
                  totalBudget: Math.max(campaign.totalBudget, dailyBudget),
                  ...(campaign.bidType === 'manual' ? { bidAmount: bidVal } : { targetCpa: bidVal }),
                })
                showToast(`已更新为日预算 ${fmtMoney(dailyBudget, 0)}`)
                setEditOpen(false)
              }}
            >
              保存
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="日预算（元）">
            <input type="number" inputMode="numeric" className="field h-11 text-[16px]" value={dailyBudget} onChange={(e) => setDailyBudget(Number(e.target.value))} />
          </Field>
          <Field label={campaign.bidType === 'manual' ? '手动点击出价（元）' : '目标转化成本 CPA（元）'}>
            <input type="number" inputMode="decimal" className="field h-11 text-[16px]" value={bidVal} onChange={(e) => setBidVal(Number(e.target.value))} />
          </Field>
        </div>
      </BottomSheet>
    </div>
  )
}
