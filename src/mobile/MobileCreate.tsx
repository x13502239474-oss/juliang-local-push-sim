import { useEffect, useMemo, useState } from 'react'
import { Check, Save, Video, Image as ImageIcon } from 'lucide-react'
import type { CampaignDraft } from '@/store/useSimStore'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { GOALS, INDUSTRIES, PROMOTION_OBJECTS, type CostControl, type DeliverySpeed, type Industry, type PromotionObject, type Targeting } from '@/types'
import { MERCHANTS } from '@/data/merchants'
import { CREATIVES, creativesFor } from '@/data/creatives'
import { ALL_INTERESTS, INDUSTRY_BENCHMARK } from '@/data/benchmarks'
import { createDefaultDraft } from '@/pages/CreateCampaign'
import { dateKey } from '@/utils/date'
import { fmtCompact, fmtMoney } from '@/utils/format'
import { Field } from '@/components/ui'

const STEPS = ['营销目标', '推广对象', '投放预算', '投放策略', '人群定向', '广告创意', '确认提交']
const CTA_OPTIONS = ['立即抢购', '到店核销', '领取优惠', '预约体验', '进入直播间', '获取报价']

export default function MobileCreate() {
  const simDate = dateKey(useSimStore((s) => s.lastTick))
  const createCampaign = useSimStore((s) => s.createCampaign)
  const savedDraft = useSimStore((s) => s.savedDraft) as CampaignDraft | null
  const saveDraft = useSimStore((s) => s.saveDraft)

  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)
  const presetMerchantId = useUiStore((s) => s.presetMerchantId)
  const setPresetMerchant = useUiStore((s) => s.setPresetMerchant)

  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<CampaignDraft>(() => {
    if (!presetMerchantId && savedDraft) return savedDraft
    return createDefaultDraft(simDate, presetMerchantId)
  })

  useEffect(() => { if (presetMerchantId) setPresetMerchant(null) }, [presetMerchantId, setPresetMerchant])

  const patch = (p: Partial<CampaignDraft>) => setDraft((d) => ({ ...d, ...p }))
  const tPatch = (v: Partial<Targeting>) => setDraft((d) => ({ ...d, targeting: { ...d.targeting, ...v } }))
  const copyPatch = (v: Partial<NonNullable<CampaignDraft['adCopy']>>) => setDraft((d) => ({
    ...d,
    adCopy: {
      title: d.adCopy?.title ?? '',
      copy: d.adCopy?.copy ?? '',
      cta: d.adCopy?.cta ?? '立即抢购',
      landingPage: d.adCopy?.landingPage ?? '',
      ...v,
    },
  }))

  const merchant = MERCHANTS.find((m) => m.id === draft.merchantId)
  const creativeList = creativesFor(draft.industry)

  const errors = useMemo(() => {
    const e: string[] = []
    if (!draft.name.trim()) e.push('请填写计划名称')
    if (!draft.merchantId) e.push('请选择推广商家')
    if (!draft.creativeIds.length) e.push('请至少选择 1 个素材')
    if (draft.dailyBudget <= 0) e.push('日预算必须大于 0')
    if (draft.totalBudget < draft.dailyBudget) e.push('总预算不能小于日预算')
    if (!draft.adCopy?.title?.trim()) e.push('请填写广告标题')
    return e
  }, [draft])

  const handleSubmit = () => {
    if (errors.length) { showToast(errors[0], 'error'); return }
    askConfirm({
      title: '确认创建并投放？',
      message: `计划「${draft.name}」日预算 ${fmtMoney(draft.dailyBudget, 0)}，提交后将进入实时模拟竞价。`,
      confirmText: '确认提交',
      onConfirm: () => {
        const id = createCampaign(draft)
        showToast('推广计划创建成功')
        navigate('detail', id)
      },
    })
  }

  return (
    <div className="space-y-3 pb-24">
      {/* Step Progress Bar */}
      <div className="bg-white rounded-xl border border-line p-3">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-semibold text-ink-900">第 {step + 1}/{STEPS.length} 步 · {STEPS[step]}</span>
          <button
            onClick={() => { saveDraft(draft); showToast('草稿已保存', 'info') }}
            className="text-brand-500 flex items-center gap-1 text-[12px]"
          >
            <Save size={13} />存草稿
          </button>
        </div>
        <div className="h-1.5 rounded-full bg-[#f2f3f5] overflow-hidden mt-2">
          <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      {/* Step 0: Marketing Goal */}
      {step === 0 && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-line p-3.5 space-y-2.5">
            <div className="text-[14px] font-semibold text-ink-900">选择营销目标</div>
            <div className="grid grid-cols-2 gap-2">
              {GOALS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => patch({ goal: g })}
                  className={`p-3 rounded-xl border text-left transition-colors ${draft.goal === g ? 'border-brand-500 bg-brand-50/70 text-brand-600 font-semibold' : 'border-line text-ink-700'}`}
                >
                  <div className="text-[13px]">{g}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-line p-3.5 space-y-3">
            <Field label="计划名称" required>
              <input className="field h-10 text-[14px]" value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="输入推广计划名称" />
            </Field>
            <Field label="广告组名称">
              <input className="field h-10 text-[14px]" value={draft.adGroupName ?? ''} onChange={(e) => patch({ adGroupName: e.target.value })} placeholder="例如：同城核心人群组" />
            </Field>
          </div>
        </div>
      )}

      {/* Step 1: Promotion Object & Merchant */}
      {step === 1 && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-line p-3.5 space-y-2.5">
            <div className="text-[14px] font-semibold text-ink-900">推广对象载体</div>
            <div className="flex flex-wrap gap-2">
              {PROMOTION_OBJECTS.map((obj) => (
                <button
                  key={obj}
                  type="button"
                  onClick={() => patch({ promotionObject: obj as PromotionObject })}
                  className={`h-9 px-3.5 rounded-full border text-[13px] ${draft.promotionObject === obj ? 'border-brand-500 bg-brand-500 text-white font-medium' : 'border-line text-ink-700'}`}
                >
                  {obj}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-line p-3.5 space-y-3">
            <Field label="选择行业">
              <select className="field h-10 text-[14px]" value={draft.industry} onChange={(e) => patch({ industry: e.target.value as Industry, merchantId: '' })}>
                {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
              </select>
            </Field>
            <div className="space-y-2 max-h-[280px] overflow-auto">
              {MERCHANTS.filter((m) => m.industry === draft.industry).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    const bm = INDUSTRY_BENCHMARK[m.industry]
                    patch({
                      merchantId: m.id,
                      productId: m.products[0]?.id,
                      name: `${m.name} · ${draft.goal}`,
                      regions: [`${m.province}/${m.city}`],
                      targetCpa: Math.round(bm.avgTicket / 3.2),
                      targeting: { ...draft.targeting, interests: bm.interestPool.slice(0, 3) },
                    })
                  }}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2 ${draft.merchantId === m.id ? 'border-brand-500 bg-brand-50/60' : 'border-line'}`}
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-ink-900 truncate">{m.name}</div>
                    <div className="text-[11px] text-ink-500 mt-0.5">{m.city} · 评分 {m.storeRating} · 均价 ¥{m.products[0]?.price}</div>
                  </div>
                  {draft.merchantId === m.id && <Check size={16} className="text-brand-500 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Budget */}
      {step === 2 && (
        <div className="bg-white rounded-xl border border-line p-3.5 space-y-3.5">
          <Field label="日预算（元）" required>
            <input type="number" inputMode="numeric" className="field h-11 text-[16px]" value={draft.dailyBudget} onChange={(e) => patch({ dailyBudget: Number(e.target.value) })} />
          </Field>
          <div className="grid grid-cols-4 gap-1.5">
            {[50000, 100000, 300000, 1000000].map((v) => (
              <button key={v} type="button" onClick={() => patch({ dailyBudget: v, totalBudget: Math.max(draft.totalBudget, v * 20) })} className="h-8 rounded-lg border border-line text-[12px] text-ink-700">
                {fmtCompact(v)}
              </button>
            ))}
          </div>
          <Field label="总预算（元）" required>
            <input type="number" inputMode="numeric" className="field h-11 text-[16px]" value={draft.totalBudget} onChange={(e) => patch({ totalBudget: Number(e.target.value) })} />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="开始日期">
              <input type="date" className="field h-10" value={draft.startDate} onChange={(e) => patch({ startDate: e.target.value })} />
            </Field>
            <Field label="结束日期">
              <input type="date" className="field h-10" value={draft.endDate} min={draft.startDate} onChange={(e) => patch({ endDate: e.target.value })} />
            </Field>
          </div>
          <Field label="预算控制方式">
            <div className="grid grid-cols-2 gap-2">
              {([['uniform', '全天均匀'], ['peak', '高峰集中']] as const).map(([v, l]) => (
                <button key={v} type="button" onClick={() => patch({ budgetMode: v })} className={`h-10 rounded-xl border text-[13px] ${draft.budgetMode === v ? 'border-brand-500 bg-brand-50 text-brand-500 font-semibold' : 'border-line text-ink-700'}`}>{l}</button>
              ))}
            </div>
          </Field>
        </div>
      )}

      {/* Step 3: Bidding & Strategy */}
      {step === 3 && (
        <div className="bg-white rounded-xl border border-line p-3.5 space-y-3.5">
          <Field label="出价方式">
            <div className="grid grid-cols-2 gap-2">
              {([['auto', '自动出价 (oCPM)'], ['manual', '手动出价 (CPC)']] as const).map(([v, l]) => (
                <button key={v} type="button" onClick={() => patch({ bidType: v })} className={`h-10 rounded-xl border text-[13px] ${draft.bidType === v ? 'border-brand-500 bg-brand-50 text-brand-500 font-semibold' : 'border-line text-ink-700'}`}>{l}</button>
              ))}
            </div>
          </Field>
          {draft.bidType === 'auto' ? (
            <Field label="目标转化成本 CPA（元）">
              <input type="number" inputMode="decimal" className="field h-11 text-[16px]" value={draft.targetCpa} onChange={(e) => patch({ targetCpa: Number(e.target.value) })} />
            </Field>
          ) : (
            <Field label="手动点击出价（元）">
              <input type="number" inputMode="decimal" step={0.1} className="field h-11 text-[16px]" value={draft.bidAmount} onChange={(e) => patch({ bidAmount: Number(e.target.value) })} />
            </Field>
          )}
          <Field label="投放速度">
            <div className="grid grid-cols-2 gap-2">
              {([['standard', '标准匀速'], ['accelerated', '加速跑量']] as [DeliverySpeed, string][]).map(([v, l]) => (
                <button key={v} type="button" onClick={() => patch({ deliverySpeed: v })} className={`h-10 rounded-xl border text-[13px] ${draft.deliverySpeed === v ? 'border-brand-500 bg-brand-50 text-brand-500 font-semibold' : 'border-line text-ink-700'}`}>{l}</button>
              ))}
            </div>
          </Field>
          <Field label="成本控制">
            <div className="grid grid-cols-3 gap-2">
              {([['strict', '严格控本'], ['balanced', '平衡放量'], ['max_conversion', '最大转化']] as [CostControl, string][]).map(([v, l]) => (
                <button key={v} type="button" onClick={() => patch({ costControl: v })} className={`h-9 rounded-xl border text-[12px] ${draft.costControl === v ? 'border-brand-500 bg-brand-50 text-brand-500 font-semibold' : 'border-line text-ink-700'}`}>{l}</button>
              ))}
            </div>
          </Field>
        </div>
      )}

      {/* Step 4: Targeting */}
      {step === 4 && (
        <div className="bg-white rounded-xl border border-line p-3.5 space-y-3.5">
          <Field label="地域范围">
            <div className="grid grid-cols-2 gap-2">
              {([['city', `当前城市 (${merchant?.city ?? '同城'})`], ['nationwide', '全国通投']] as const).map(([v, l]) => (
                <button key={v} type="button" onClick={() => patch({ regionMode: v, regions: v === 'nationwide' ? [] : [`${merchant?.province ?? '广东省'}/${merchant?.city ?? '深圳市'}`] })}
                  className={`h-10 rounded-xl border text-[12px] ${draft.regionMode === v ? 'border-brand-500 bg-brand-50 text-brand-500 font-semibold' : 'border-line text-ink-700'}`}>{l}</button>
              ))}
            </div>
          </Field>
          <Field label={`门店辐射半径：${draft.targeting.radiusKm} km`}>
            <input type="range" min={1} max={30} className="w-full accent-brand-500" value={draft.targeting.radiusKm} onChange={(e) => tPatch({ radiusKm: Number(e.target.value) })} />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="最小年龄">
              <input type="number" inputMode="numeric" className="field h-10" value={draft.targeting.ageMin} onChange={(e) => tPatch({ ageMin: Number(e.target.value) })} />
            </Field>
            <Field label="最大年龄">
              <input type="number" inputMode="numeric" className="field h-10" value={draft.targeting.ageMax} onChange={(e) => tPatch({ ageMax: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="性别定向">
            <div className="grid grid-cols-3 gap-2">
              {(['不限', '男', '女'] as const).map((g) => (
                <button key={g} type="button" onClick={() => tPatch({ gender: g })} className={`h-9 rounded-xl border text-[13px] ${draft.targeting.gender === g ? 'border-brand-500 bg-brand-50 text-brand-500 font-semibold' : 'border-line text-ink-700'}`}>{g}</button>
              ))}
            </div>
          </Field>
          <Field label="兴趣偏好">
            <div className="flex flex-wrap gap-1.5">
              {ALL_INTERESTS.slice(0, 12).map((tag) => {
                const on = draft.targeting.interests.includes(tag)
                return (
                  <button key={tag} type="button" onClick={() => tPatch({ interests: on ? draft.targeting.interests.filter((x) => x !== tag) : [...draft.targeting.interests, tag] })}
                    className={`px-3 h-8 rounded-full border text-[12px] ${on ? 'border-brand-500 bg-brand-50 text-brand-500 font-medium' : 'border-line text-ink-600'}`}>{tag}</button>
                )
              })}
            </div>
          </Field>
        </div>
      )}

      {/* Step 5: Creative */}
      {step === 5 && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-line p-3.5 space-y-2.5">
            <div className="text-[14px] font-semibold text-ink-900">选择广告素材（已选 {draft.creativeIds.length}/3）</div>
            <div className="grid grid-cols-2 gap-2">
              {creativeList.slice(0, 6).map((c) => {
                const on = draft.creativeIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      if (on) patch({ creativeIds: draft.creativeIds.filter((x) => x !== c.id) })
                      else if (draft.creativeIds.length < 3) patch({ creativeIds: [...draft.creativeIds, c.id] })
                    }}
                    className={`rounded-xl border overflow-hidden text-left ${on ? 'border-brand-500 ring-1 ring-brand-500/30' : 'border-line'}`}
                  >
                    <div className="h-[64px] relative flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${c.tint}22, ${c.tint}99)` }}>
                      {c.type === 'video' ? <Video size={18} color={c.tint} /> : <ImageIcon size={18} color={c.tint} />}
                      {on && <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-brand-500 text-white flex items-center justify-center"><Check size={11} /></span>}
                    </div>
                    <div className="p-2">
                      <div className="text-[12px] font-medium truncate">{c.name}</div>
                      <div className="text-[10px] text-ink-400">质量 {(c.quality * 100).toFixed(0)}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-line p-3.5 space-y-3">
            <Field label="广告标题" required>
              <input className="field h-10 text-[14px]" value={draft.adCopy?.title ?? ''} onChange={(e) => copyPatch({ title: e.target.value })} />
            </Field>
            <Field label="广告文案">
              <textarea className="field h-16 py-2 text-[14px]" value={draft.adCopy?.copy ?? ''} onChange={(e) => copyPatch({ copy: e.target.value })} />
            </Field>
            <Field label="行动按钮 (CTA)">
              <select className="field h-10 text-[14px]" value={draft.adCopy?.cta ?? '立即抢购'} onChange={(e) => copyPatch({ cta: e.target.value })}>
                {CTA_OPTIONS.map((o) => <option key={o}>{o}</option>)}
              </select>
            </Field>
          </div>
        </div>
      )}

      {/* Step 6: Summary */}
      {step === 6 && (
        <div className="bg-white rounded-xl border border-line p-4 space-y-2.5 text-[13px]">
          <div className="text-[15px] font-semibold text-ink-900 pb-2 border-b border-line">{draft.name || '未命名计划'}</div>
          {[
            ['营销目标', `${draft.goal} · ${draft.promotionObject ?? '团购套餐'}`],
            ['推广商家', `${merchant?.name ?? '-'} (${draft.industry})`],
            ['预算设置', `日 ${fmtMoney(draft.dailyBudget, 0)} / 总 ${fmtMoney(draft.totalBudget, 0)}`],
            ['出价策略', draft.bidType === 'auto' ? `自动 · CPA ¥${draft.targetCpa}` : `手动 · ¥${draft.bidAmount}/点击`],
            ['人群定向', `${draft.targeting.ageMin}-${draft.targeting.ageMax}岁 · ${draft.targeting.gender} · 半径${draft.targeting.radiusKm}km`],
            ['广告创意', `${draft.creativeIds.length} 个素材 · ${draft.adCopy?.cta ?? '立即抢购'}`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 py-1">
              <span className="text-ink-500 shrink-0">{k}</span>
              <span className="text-ink-900 text-right">{v}</span>
            </div>
          ))}
          {errors.length > 0 && (
            <div className="p-2.5 rounded-lg bg-[#fff1f0] text-[#f53f3f] text-[12px]">待完善：{errors[0]}</div>
          )}
        </div>
      )}

      {/* Sticky Keyboard-safe Bottom Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-line px-3.5 py-2.5 pb-safe flex items-center gap-2.5 z-40">
        {step > 0 ? (
          <button type="button" className="btn-default h-11 px-4 rounded-xl text-[14px]" onClick={() => setStep(step - 1)}>上一步</button>
        ) : (
          <button type="button" className="btn-default h-11 px-4 rounded-xl text-[14px]" onClick={() => navigate('campaigns')}>取消</button>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn-primary flex-1 h-11 rounded-xl text-[14px]" onClick={() => setStep(step + 1)}>下一步：{STEPS[step + 1]}</button>
        ) : (
          <button type="button" className="btn-primary flex-1 h-11 rounded-xl text-[14px]" onClick={handleSubmit}>确认提交并投放</button>
        )}
      </div>
    </div>
  )
}
