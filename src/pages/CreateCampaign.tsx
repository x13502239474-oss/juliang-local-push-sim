import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Image as ImageIcon, Video, Info, Save, Smartphone } from 'lucide-react'
import type { CampaignDraft } from '@/store/useSimStore'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { GOALS, INDUSTRIES, PROMOTION_OBJECTS, type CostControl, type DeliverySpeed, type Industry, type PromotionObject, type Targeting } from '@/types'
import { MERCHANTS } from '@/data/merchants'
import { CREATIVES, creativesFor } from '@/data/creatives'
import { REGIONS, getCities, getDistricts } from '@/data/regions'
import { ALL_INTERESTS, ALL_INTENTS, INDUSTRY_BENCHMARK } from '@/data/benchmarks'
import { suggestBidRange } from '@/engine/simulation'
import { Breadcrumb } from '@/components/layout'
import { Field, Panel, RadioCards, CheckBox, Segmented } from '@/components/ui'
import { dateKey, shiftDate } from '@/utils/date'
import { fmtCompact, fmtMoney } from '@/utils/format'

const STEPS = [
  '营销目标',
  '推广对象',
  '投放预算',
  '投放策略',
  '人群定向',
  '广告创意',
  '确认提交',
]

const CTA_OPTIONS = ['立即抢购', '到店核销', '领取优惠', '预约体验', '进入直播间', '获取报价']

export function createDefaultDraft(simDate: string, presetId?: string | null): CampaignDraft {
  const preset = MERCHANTS.find((m) => m.id === presetId) ?? MERCHANTS[0]
  const benchmark = INDUSTRY_BENCHMARK[preset.industry]
  const firstCreative = creativesFor(preset.industry)[0]?.id
  return {
    name: presetId ? `${preset.name} · 团购套餐推广` : `${preset.name} · 团购套餐推广`,
    adGroupName: `${preset.city}核心人群广告组`,
    merchantId: preset.id,
    goal: '团购套餐推广',
    promotionObject: '团购套餐',
    productId: preset.products[0]?.id,
    industry: preset.industry,
    regionMode: 'city',
    regions: [`${preset.province}/${preset.city}`],
    targeting: {
      ageMin: 22, ageMax: 45, gender: '不限', consumption: '中',
      interests: benchmark.interestPool.slice(0, 3),
      intents: ALL_INTENTS.slice(0, 2),
      activeHours: Array.from({ length: 24 }, (_, i) => i),
      customAudience: false, radiusKm: 5,
    },
    dailyBudget: 80000,
    totalBudget: 3000000,
    bidType: 'auto',
    bidAmount: 2.0,
    targetCpa: Math.round(benchmark.avgTicket / 3.2),
    budgetMode: 'uniform',
    deliverySpeed: 'standard',
    costControl: 'balanced',
    startDate: simDate,
    endDate: shiftDate(simDate, 30),
    creativeIds: firstCreative ? [firstCreative] : [],
    adCopy: {
      title: `${preset.name}限时特惠，同城热销爆款`,
      copy: `附近高分好店，${preset.products[0]?.name ?? '精选套餐'}限时直降，到店核销免排队。`,
      cta: '立即抢购',
      landingPage: `https://local.douyin.com/poi/${preset.id}`,
    },
  }
}

export default function CreateCampaign() {
  const simDate = dateKey(useSimStore((s) => s.lastTick))
  const createCampaign = useSimStore((s) => s.createCampaign)
  const savedDraft = useSimStore((s) => s.savedDraft) as CampaignDraft | null
  const saveDraft = useSimStore((s) => s.saveDraft)
  const balance = useSimStore((s) => s.account.balance)

  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)
  const presetMerchantId = useUiStore((s) => s.presetMerchantId)
  const setPresetMerchant = useUiStore((s) => s.setPresetMerchant)

  const [step, setStep] = useState(0)
  const [requireReview, setRequireReview] = useState(false)
  const [showAllCreatives, setShowAllCreatives] = useState(false)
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
  const province = draft.regions[0]?.split('/')[0] ?? '广东省'
  const city = draft.regions[0]?.split('/')[1] ?? getCities(province)[0]
  const cities = getCities(province)
  const districts = getDistricts(province, city)
  const bidRange = suggestBidRange(draft.industry, city)
  const benchmark = INDUSTRY_BENCHMARK[draft.industry]

  const toggleIn = (list: string[], v: string) => list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
  const toggleHour = (h: number) => tPatch({
    activeHours: draft.targeting.activeHours.includes(h)
      ? draft.targeting.activeHours.filter((x) => x !== h)
      : [...draft.targeting.activeHours, h],
  })

  const errors = useMemo(() => {
    const e: string[] = []
    if (!draft.name.trim()) e.push('请填写计划名称')
    if (!draft.merchantId) e.push('请选择推广商家/门店')
    if (!draft.creativeIds.length) e.push('请至少选择 1 个广告素材')
    if (draft.dailyBudget <= 0) e.push('日预算必须大于 0')
    if (draft.totalBudget < draft.dailyBudget) e.push('总预算不能小于日预算')
    if (draft.targeting.activeHours.length === 0) e.push('请至少选择 1 个投放时段')
    if (draft.regionMode !== 'nationwide' && draft.regions.length === 0) e.push('请选择推广地域')
    if (!draft.adCopy?.title?.trim()) e.push('请填写广告标题')
    return e
  }, [draft])

  const submit = () => {
    if (errors.length) { showToast(errors[0], 'error'); return }
    askConfirm({
      title: '确认提交推广计划',
      message: `计划「${draft.name}」将创建并进入${requireReview ? '平台审核队列（1个模拟小时完成）' : '实时模拟投放队列'}。\n日预算 ${fmtMoney(draft.dailyBudget)}，总预算 ${fmtMoney(draft.totalBudget)}。`,
      confirmText: '确认提交',
      onConfirm: () => {
        const id = createCampaign(draft, { requireReview })
        showToast(requireReview ? '计划已提交审核，推进 1 小时后自动出结果' : '推广计划创建成功，已进入投放状态')
        navigate('detail', id)
      },
    })
  }

  const creativeList = showAllCreatives ? CREATIVES : creativesFor(draft.industry)
  const previewCreative = CREATIVES.find((c) => c.id === draft.creativeIds[0])

  return (
    <div className="space-y-3">
      <Breadcrumb items={[{ label: '推广管理', onClick: () => navigate('campaigns') }, { label: '新建推广计划' }]} />

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-[18px] font-semibold text-ink-900">新建推广计划（7 步标准向导）</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">按真实巨量本地推链路完成营销目标、推广对象、预算、策略、定向与创意配置</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="btn-default"
            onClick={() => { saveDraft(draft); showToast('草稿已保存至本地，下次可继续编辑', 'info') }}
          >
            <Save size={14} />保存草稿
          </button>
          <button className="btn-default" onClick={() => navigate('campaigns')}>取消</button>
        </div>
      </div>

      <div className="panel flex">
        {/* Left Stepper */}
        <div className="w-[196px] border-r border-line py-4 shrink-0 bg-[#fafbfc]">
          {STEPS.map((s, i) => (
            <button
              key={s}
              onClick={() => setStep(i)}
              className={`w-full h-11 flex items-center gap-3 px-4 text-[13px] transition-colors ${step === i ? 'bg-brand-50 text-brand-500 font-semibold border-r-2 border-brand-500' : 'text-ink-500 hover:bg-[#f2f3f5]'}`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0 ${i < step ? 'bg-[#00a870] text-white' : step === i ? 'bg-brand-500 text-white' : 'bg-[#e5e6eb] text-ink-500'}`}>
                {i < step ? <Check size={12} /> : i + 1}
              </span>
              <span className="truncate">{s}</span>
            </button>
          ))}
          <div className="mt-6 px-4 text-[11px] text-ink-400 leading-5">
            不同营销目标、出价策略、定向范围与创意质量都会真实参与模拟引擎的竞价与转化计算。
          </div>
        </div>

        {/* Right Form Content */}
        <div className="flex-1 p-5 min-w-0">
          {/* Step 0: Marketing Goal */}
          {step === 0 && (
            <div className="space-y-4">
              <Panel title="第一步：选择营销目标">
                <RadioCards
                  value={draft.goal}
                  onChange={(v) => patch({ goal: v })}
                  options={GOALS.map((g) => ({
                    value: g,
                    label: g,
                    desc: {
                      '门店推广': '提升同城门店访问、团购页浏览与到店客流',
                      '商品推广': '直接推广本地零售/核销商品，追求成交转化',
                      '团购套餐推广': '主推高性价比团购套餐，转化效率最高',
                      '直播间推广': '为本地商家直播间实时加热引流，放大流量池',
                      '短视频推广': '放大优质短视频曝光与互动，兼顾种草成交',
                      '获取线索': '收集潜在客户咨询/留资，适合教培医美等高客单',
                    }[g],
                  }))}
                  columns={3}
                />
              </Panel>
              <Panel title="计划与广告组命名">
                <div className="grid grid-cols-2 gap-4">
                  <Field label="推广计划名称" required>
                    <input className="field" value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="例如：蜀大侠国贸店 · 团购套餐放量" />
                  </Field>
                  <Field label="广告组名称">
                    <input className="field" value={draft.adGroupName ?? ''} onChange={(e) => patch({ adGroupName: e.target.value })} placeholder="例如：25-40岁美食高潜组" />
                  </Field>
                </div>
              </Panel>
            </div>
          )}

          {/* Step 1: Promotion Object */}
          {step === 1 && (
            <div className="space-y-4">
              <Panel title="第二步：选择推广对象载体">
                <RadioCards
                  value={draft.promotionObject ?? '团购套餐'}
                  onChange={(v) => patch({ promotionObject: v as PromotionObject })}
                  options={PROMOTION_OBJECTS.map((obj) => ({
                    value: obj,
                    label: obj,
                    desc: {
                      '门店': '推广实体门店 POI 主页',
                      '商品': '推广单品或储值卡',
                      '团购套餐': '推广多人餐/体验券套餐',
                      '直播间': '推广商家官方抖音直播间',
                      '短视频素材': '推广达人探店/商家自拍视频',
                    }[obj],
                  }))}
                  columns={3}
                />
              </Panel>
              <Panel title="绑定推广商家与具体商品">
                <div className="flex items-center gap-2 mb-3">
                  <select className="field w-[150px]" value={draft.industry} onChange={(e) => patch({ industry: e.target.value as Industry, merchantId: '' })}>
                    {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
                  </select>
                  <span className="text-[12px] text-ink-500">共 {MERCHANTS.filter((m) => m.industry === draft.industry).length} 家可选商家</span>
                </div>
                <div className="grid grid-cols-3 gap-2 max-h-[260px] overflow-auto pr-1">
                  {MERCHANTS.filter((m) => m.industry === draft.industry).map((m) => (
                    <button
                      type="button"
                      key={m.id}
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
                      className={`text-left p-3 rounded border transition-colors ${draft.merchantId === m.id ? 'border-brand-500 bg-brand-50/60' : 'border-line hover:border-[#c9cdd4]'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-medium text-ink-900">{m.name}</span>
                        {draft.merchantId === m.id && <Check size={14} className="text-brand-500 shrink-0" />}
                      </div>
                      <div className="text-[11px] text-ink-500 mt-1">{m.city} · 评分 {m.storeRating} · 转化 {(m.historicalCvr * 100).toFixed(1)}%</div>
                      <div className="text-[11px] text-ink-400 mt-0.5 truncate">{m.products.map((p) => `${p.name} ¥${p.price}`).join(' / ')}</div>
                    </button>
                  ))}
                </div>
                {merchant && (
                  <div className="mt-3 pt-3 border-t border-line">
                    <div className="text-[12px] text-ink-500 mb-2">选择主推商品 / 套餐（影响成交客单价）：</div>
                    <div className="flex gap-2 flex-wrap">
                      {merchant.products.map((prod) => (
                        <button
                          type="button"
                          key={prod.id}
                          onClick={() => patch({ productId: prod.id })}
                          className={`px-3 py-1.5 rounded border text-[12px] ${draft.productId === prod.id ? 'border-brand-500 bg-brand-50 text-brand-500 font-medium' : 'border-line text-ink-700'}`}
                        >
                          {prod.name} · <span className="num">¥{prod.price}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </Panel>
            </div>
          )}

          {/* Step 2: Budget & Schedule */}
          {step === 2 && (
            <div className="space-y-4">
              <Panel title="第三步：预算与排期设置" extra={<span className="text-[11px] text-ink-400">可用余额 {fmtMoney(balance)}</span>}>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="日预算（元）" required hint="达到日预算后计划自动进入「预算不足」状态，次日恢复">
                    <input type="number" min={100} step={1000} className="field" value={draft.dailyBudget} onChange={(e) => patch({ dailyBudget: Number(e.target.value) })} />
                  </Field>
                  <Field label="总预算（元）" required hint="总预算耗尽后计划自动结束">
                    <input type="number" min={draft.dailyBudget} step={10000} className="field" value={draft.totalBudget} onChange={(e) => patch({ totalBudget: Number(e.target.value) })} />
                  </Field>
                </div>
                <div className="flex gap-2 mt-3 flex-wrap">
                  {[50000, 150000, 500000, 2000000].map((v) => (
                    <button type="button" key={v} className="btn-default h-7 text-[12px]" onClick={() => patch({ dailyBudget: v, totalBudget: Math.max(draft.totalBudget, v * 20) })}>
                      快捷日预算 {fmtCompact(v)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-line">
                  <Field label="开始日期" required>
                    <input type="date" className="field" value={draft.startDate} onChange={(e) => patch({ startDate: e.target.value })} />
                  </Field>
                  <Field label="结束日期" required>
                    <input type="date" className="field" value={draft.endDate} min={draft.startDate} onChange={(e) => patch({ endDate: e.target.value })} />
                  </Field>
                  <Field label="预算控制方式">
                    <select className="field" value={draft.budgetMode} onChange={(e) => patch({ budgetMode: e.target.value as CampaignDraft['budgetMode'] })}>
                      <option value="uniform">全天均匀控制</option>
                      <option value="peak">行业高峰集中控制</option>
                    </select>
                  </Field>
                </div>
              </Panel>
              <Panel title="投放时段" extra={<span className="text-[11px] text-ink-400">已选 {draft.targeting.activeHours.length} / 24 小时</span>}>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: 24 }, (_, h) => (
                    <button
                      type="button"
                      key={h}
                      onClick={() => toggleHour(h)}
                      className={`w-[50px] h-7 rounded text-[11px] num border ${draft.targeting.activeHours.includes(h) ? 'bg-brand-500 border-brand-500 text-white' : 'border-line text-ink-500'}`}
                    >
                      {String(h).padStart(2, '0')}:00
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="btn-default h-7 text-[12px]" onClick={() => tPatch({ activeHours: Array.from({ length: 24 }, (_, i) => i) })}>全天 24 小时</button>
                  <button type="button" className="btn-default h-7 text-[12px]" onClick={() => tPatch({ activeHours: benchmark.peakHours })}>仅行业高峰</button>
                </div>
              </Panel>
            </div>
          )}

          {/* Step 3: Bidding & Delivery Strategy */}
          {step === 3 && (
            <div className="space-y-4">
              <Panel title="第四步：投放策略与出价">
                <div className="space-y-4">
                  <div>
                    <label className="label">出价方式</label>
                    <RadioCards
                      value={draft.bidType}
                      onChange={(v) => patch({ bidType: v })}
                      options={[
                        { value: 'auto', label: '自动出价（oCPM）', desc: '系统按目标转化成本自动探索最优竞价' },
                        { value: 'manual', label: '手动出价（CPC）', desc: '自主控制单次点击出价，适合精准控本' },
                      ]}
                      columns={2}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {draft.bidType === 'auto' ? (
                      <Field label="目标转化成本 CPA（元）" hint={`行业参考 ¥${Math.round(benchmark.avgTicket / 3.2)} 附近`}>
                        <input type="number" min={5} className="field" value={draft.targetCpa} onChange={(e) => patch({ targetCpa: Number(e.target.value) })} />
                      </Field>
                    ) : (
                      <Field label="手动点击出价（元）" hint={`建议区间 ¥${bidRange[0]} ~ ¥${bidRange[1]}`}>
                        <input type="number" min={0.1} step={0.1} className="field" value={draft.bidAmount} onChange={(e) => patch({ bidAmount: Number(e.target.value) })} />
                      </Field>
                    )}
                    <Field label="投放速度">
                      <Segmented
                        value={draft.deliverySpeed ?? 'standard'}
                        onChange={(v) => patch({ deliverySpeed: v as DeliverySpeed })}
                        options={[
                          { label: '标准匀速', value: 'standard' },
                          { label: '加速跑量', value: 'accelerated' },
                        ]}
                      />
                    </Field>
                  </div>
                  <div>
                    <label className="label">成本控制模式</label>
                    <RadioCards
                      value={draft.costControl ?? 'balanced'}
                      onChange={(v) => patch({ costControl: v as CostControl })}
                      options={[
                        { value: 'strict', label: '严格控本', desc: '出价偏保守，CPA 更稳但跑量略慢' },
                        { value: 'balanced', label: '平衡放量（推荐）', desc: '兼顾转化成本与拿量规模' },
                        { value: 'max_conversion', label: '最大转化', desc: '提高竞价激进度，优先消耗预算抢量' },
                      ]}
                      columns={3}
                    />
                  </div>
                </div>
              </Panel>
            </div>
          )}

          {/* Step 4: Audience Targeting */}
          {step === 4 && (
            <div className="space-y-4">
              <Panel title="第五步：地域与门店周边半径">
                <div className="mb-3">
                  <Segmented
                    value={draft.regionMode}
                    onChange={(v) => patch({
                      regionMode: v,
                      regions: v === 'nationwide' ? [] : v === 'province' ? [province] : v === 'city' ? [`${province}/${city}`] : [`${province}/${city}/${districts[0] ?? ''}`],
                    })}
                    options={[
                      { label: '全国', value: 'nationwide' },
                      { label: '按省份', value: 'province' },
                      { label: '按城市', value: 'city' },
                      { label: '按区县', value: 'district' },
                    ]}
                  />
                </div>
                {draft.regionMode === 'province' && (
                  <div className="grid grid-cols-6 gap-1.5">
                    {REGIONS.map((r) => (
                      <button type="button" key={r.name} onClick={() => patch({ regions: toggleIn(draft.regions, r.name) })}
                        className={`h-7 px-2 rounded border text-[12px] truncate ${draft.regions.includes(r.name) ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line'}`}>
                        {r.name}
                      </button>
                    ))}
                  </div>
                )}
                {(draft.regionMode === 'city' || draft.regionMode === 'district') && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="text-ink-500 w-10">省份</span>
                      <select className="field w-[160px]" value={province} onChange={(e) => {
                        const pv = e.target.value
                        const ct = getCities(pv)[0]
                        patch({ regions: draft.regionMode === 'district' ? [`${pv}/${ct}/${getDistricts(pv, ct)[0] ?? ''}`] : [`${pv}/${ct}`] })
                      }}>
                        {REGIONS.map((r) => <option key={r.name}>{r.name}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {cities.map((c) => {
                        const key = `${province}/${c}`
                        const on = draft.regions.some((r) => r.startsWith(key))
                        return (
                          <button type="button" key={c} onClick={() => patch({ regions: on ? draft.regions.filter((r) => !r.startsWith(key)) : [...draft.regions, key] })}
                            className={`h-7 px-2 rounded border text-[12px] truncate ${on ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line'}`}>
                            {c}
                          </button>
                        )
                      })}
                    </div>
                    {draft.regionMode === 'district' && (
                      <div className="grid grid-cols-6 gap-1.5 pt-2 border-t border-line">
                        {districts.map((di) => {
                          const key = `${province}/${city}/${di}`
                          return (
                            <button type="button" key={di} onClick={() => patch({ regions: toggleIn(draft.regions, key) })}
                              className={`h-7 px-2 rounded border text-[12px] truncate ${draft.regions.includes(key) ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line'}`}>
                              {di}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </Panel>
              <Panel title="人口属性、兴趣与人群包">
                <div className="grid grid-cols-2 gap-4">
                  <Field label="年龄区间">
                    <div className="flex items-center gap-2">
                      <input type="number" min={18} max={65} className="field w-20" value={draft.targeting.ageMin} onChange={(e) => tPatch({ ageMin: Number(e.target.value) })} />
                      <span className="text-ink-400">至</span>
                      <input type="number" min={18} max={65} className="field w-20" value={draft.targeting.ageMax} onChange={(e) => tPatch({ ageMax: Number(e.target.value) })} />
                      <span className="text-[12px] text-ink-400">岁</span>
                    </div>
                  </Field>
                  <Field label="门店辐射半径">
                    <div className="flex items-center gap-2">
                      <input type="range" min={1} max={30} className="flex-1 accent-brand-500" value={draft.targeting.radiusKm} onChange={(e) => tPatch({ radiusKm: Number(e.target.value) })} />
                      <span className="text-[12px] num w-12">{draft.targeting.radiusKm} km</span>
                    </div>
                  </Field>
                  <Field label="性别">
                    <Segmented value={draft.targeting.gender} onChange={(v) => tPatch({ gender: v })} options={[{ label: '不限', value: '不限' }, { label: '男', value: '男' }, { label: '女', value: '女' }]} />
                  </Field>
                  <Field label="消费倾向">
                    <Segmented value={draft.targeting.consumption} onChange={(v) => tPatch({ consumption: v })} options={[{ label: '不限', value: '不限' }, { label: '高', value: '高' }, { label: '中', value: '中' }, { label: '低', value: '低' }]} />
                  </Field>
                </div>
                <div className="mt-4">
                  <label className="label">兴趣偏好</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_INTERESTS.map((tag) => (
                      <button type="button" key={tag} onClick={() => tPatch({ interests: toggleIn(draft.targeting.interests, tag) })}
                        className={`px-2.5 h-7 rounded-full border text-[12px] ${draft.targeting.interests.includes(tag) ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line text-ink-500'}`}>
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-3">
                  <CheckBox checked={draft.targeting.customAudience} label="启用自定义 DMP 人群包（提升转化精准度）" onChange={(v) => tPatch({ customAudience: v })} />
                </div>
              </Panel>
            </div>
          )}

          {/* Step 5: Creative & Live Preview */}
          {step === 5 && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-4">
              <div className="space-y-4">
                <Panel title="第六步：选择视频 / 图片素材（最多 3 个）" extra={<CheckBox checked={showAllCreatives} label="全部行业素材" onChange={setShowAllCreatives} />}>
                  <div className="grid grid-cols-3 gap-2.5">
                    {creativeList.map((c) => {
                      const on = draft.creativeIds.includes(c.id)
                      return (
                        <button
                          type="button"
                          key={c.id}
                          onClick={() => {
                            if (on) patch({ creativeIds: draft.creativeIds.filter((x) => x !== c.id) })
                            else if (draft.creativeIds.length < 3) patch({ creativeIds: [...draft.creativeIds, c.id] })
                          }}
                          className={`text-left rounded border overflow-hidden ${on ? 'border-brand-500 ring-1 ring-brand-500/20' : 'border-line'}`}
                        >
                          <div className="h-[74px] relative flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${c.tint}22, ${c.tint}99)` }}>
                            <div className="w-9 h-9 rounded-full bg-white/85 flex items-center justify-center">
                              {c.type === 'video' ? <Video size={16} color={c.tint} /> : <ImageIcon size={16} color={c.tint} />}
                            </div>
                            <span className="absolute bottom-1 right-1 text-[10px] bg-black/50 text-white px-1 rounded">{c.duration}</span>
                            {on && <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-brand-500 text-white flex items-center justify-center"><Check size={10} /></span>}
                          </div>
                          <div className="p-2">
                            <div className="text-[12px] font-medium truncate">{c.name}</div>
                            <div className="text-[10px] text-ink-400 mt-0.5">质量分 {(c.quality * 100).toFixed(0)} · {c.type === 'video' ? '视频' : '图片'}</div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </Panel>
                <Panel title="广告文案与行动按钮">
                  <div className="space-y-3">
                    <Field label="广告标题" required hint="注意：含“绝对/第一/100%”等极限词将在开启审核时被拒审">
                      <input className="field" value={draft.adCopy?.title ?? ''} onChange={(e) => copyPatch({ title: e.target.value })} />
                    </Field>
                    <Field label="广告文案">
                      <textarea className="field h-16 py-2" value={draft.adCopy?.copy ?? ''} onChange={(e) => copyPatch({ copy: e.target.value })} />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="行动按钮 (CTA)">
                        <select className="field" value={draft.adCopy?.cta ?? '立即抢购'} onChange={(e) => copyPatch({ cta: e.target.value })}>
                          {CTA_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </Field>
                      <Field label="落地页链接">
                        <input className="field" value={draft.adCopy?.landingPage ?? ''} onChange={(e) => copyPatch({ landingPage: e.target.value })} />
                      </Field>
                    </div>
                  </div>
                </Panel>
              </div>

              {/* Live Douyin Feed Preview */}
              <div className="panel p-3 h-fit sticky top-0">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-900 mb-2.5">
                  <Smartphone size={14} className="text-brand-500" />抖音本地推信息流预览
                </div>
                <div className="rounded-xl overflow-hidden border border-line bg-[#111318] text-white aspect-[9/16] relative flex flex-col justify-end p-3.5">
                  <div
                    className="absolute inset-0 opacity-70"
                    style={{ background: `linear-gradient(160deg, ${previewCreative?.tint ?? '#3370ff'}66, #111318 78%)` }}
                  />
                  <div className="relative z-10 space-y-2">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/45 text-[10px]">
                      <span>{merchant?.city ?? '同城'} · {draft.targeting.radiusKm}km</span>
                    </div>
                    <div className="text-[13px] font-semibold leading-5">{draft.adCopy?.title || '广告标题预览'}</div>
                    <div className="text-[11px] text-white/80 leading-4 line-clamp-2">{draft.adCopy?.copy || '广告文案预览'}</div>
                    <div className="pt-1">
                      <div className="w-full h-8 rounded bg-[#fe2c55] text-white text-[12px] font-semibold flex items-center justify-center">
                        {draft.adCopy?.cta || '立即抢购'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 6: Summary & Submit */}
          {step === 6 && (
            <div className="space-y-4">
              <Panel title="第七步：确认完整投放配置">
                <div className="text-[15px] font-semibold text-ink-900 mb-3">{draft.name || '未命名计划'}</div>
                <table className="w-full text-[13px]">
                  <tbody>
                    {[
                      ['营销目标 / 推广对象', `${draft.goal} · ${draft.promotionObject ?? '团购套餐'}`],
                      ['绑定商家 / 行业', `${merchant?.name ?? '-'}（${draft.industry}）`],
                      ['预算设置', `日预算 ${fmtMoney(draft.dailyBudget)} · 总预算 ${fmtMoney(draft.totalBudget)}（${draft.budgetMode === 'peak' ? '高峰集中' : '均匀控制'}）`],
                      ['投放排期', `${draft.startDate} 至 ${draft.endDate} · ${draft.targeting.activeHours.length} 小时/天`],
                      ['出价与策略', `${draft.bidType === 'auto' ? `自动出价（目标 CPA ¥${draft.targetCpa}）` : `手动出价（¥${draft.bidAmount}/点击）`} · ${draft.deliverySpeed === 'accelerated' ? '加速跑量' : '标准匀速'}`],
                      ['受众定向', `${draft.regionMode === 'nationwide' ? '全国' : draft.regions.join('、').replace(/\//g, ' · ')} · ${draft.targeting.ageMin}-${draft.targeting.ageMax}岁 · ${draft.targeting.gender} · 半径 ${draft.targeting.radiusKm}km`],
                      ['广告创意', `${draft.creativeIds.length} 个素材 · 标题「${draft.adCopy?.title ?? ''}」· 按钮「${draft.adCopy?.cta ?? ''}」`],
                    ].map(([k, v]) => (
                      <tr key={k} className="border-b border-line last:border-0">
                        <td className="py-2.5 w-[150px] text-ink-500">{k}</td>
                        <td className="py-2.5 text-ink-900">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-4 pt-3 border-t border-line">
                  <CheckBox
                    checked={requireReview}
                    onChange={setRequireReview}
                    label="开启模拟平台审核流程（提交后进入「审核中」，推进 1 个模拟小时自动出审核结果）"
                  />
                </div>
              </Panel>
              <div className="flex items-start gap-2 p-3 rounded border border-[#b8d0ff] bg-[#f2f7ff] text-[12px] text-ink-700 leading-5">
                <Info size={15} className="shrink-0 mt-0.5 text-brand-500" />
                提交后计划将真实进入模拟竞价引擎，按小时产生曝光、点击、转化与资金流水，所有数据保存在本地浏览器中。
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-between mt-5 pt-4 border-t border-line">
            <div className="text-[12px] text-ink-400">
              {errors.length > 0 && step === 6 ? <span className="text-[#f53f3f]">待完善：{errors[0]}</span> : `第 ${step + 1} / ${STEPS.length} 步 · ${STEPS[step]}`}
            </div>
            <div className="flex gap-2">
              {step > 0 && <button type="button" className="btn-default" onClick={() => setStep(step - 1)}><ChevronLeft size={14} />上一步</button>}
              {step < STEPS.length - 1 ? (
                <button type="button" className="btn-primary" onClick={() => setStep(step + 1)}>下一步<ChevronRight size={14} /></button>
              ) : (
                <button type="button" className="btn-primary" onClick={submit}>确认提交并投放</button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
