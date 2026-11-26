import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Store, Image as ImageIcon, Video, Info } from 'lucide-react'
import type { CampaignDraft } from '@/store/useSimStore'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { GOALS, INDUSTRIES, type Industry, type Targeting } from '@/types'
import { MERCHANTS } from '@/data/merchants'
import { CREATIVES, creativesFor } from '@/data/creatives'
import { REGIONS, getCities, getDistricts } from '@/data/regions'
import { ALL_INTERESTS, ALL_INTENTS, INDUSTRY_BENCHMARK } from '@/data/benchmarks'
import { suggestBidRange } from '@/engine/simulation'
import { Breadcrumb } from '@/components/layout'
import { Field, Panel, RadioCards, CheckBox, Segmented } from '@/components/ui'
import { dateKey, shiftDate } from '@/utils/date'
import { fmtCompact, fmtMoney } from '@/utils/format'

const STEPS = ['推广目标', '受众定向', '投放内容', '排期与出价', '确认提交']

function defaultDraft(simDate: string, presetId?: string | null): CampaignDraft {
  const preset = MERCHANTS.find((m) => m.id === presetId)
  return {
    name: preset ? `${preset.name} · 团购套餐推广` : '',
    merchantId: preset?.id ?? '',
    goal: '团购套餐推广',
    industry: preset?.industry ?? '餐饮美食',
    regionMode: 'city',
    regions: ['广东省/深圳市'],
    targeting: {
      ageMin: 22, ageMax: 45, gender: '不限', consumption: '不限',
      interests: [], intents: [], activeHours: Array.from({ length: 24 }, (_, i) => i),
      customAudience: false, radiusKm: 5,
    },
    dailyBudget: 50000,
    totalBudget: 2000000,
    bidType: 'auto',
    bidAmount: 1.8,
    targetCpa: 60,
    budgetMode: 'uniform',
    startDate: simDate,
    endDate: shiftDate(simDate, 30),
    creativeIds: [],
  }
}

type SetDraft = (d: CampaignDraft) => void

function StepGoal({ d, set, patch }: { d: CampaignDraft; set: SetDraft; patch: (p: Partial<CampaignDraft>) => void }) {
  const merchant = MERCHANTS.find((m) => m.id === d.merchantId)
  return (
    <div className="space-y-5">
      <Panel title="选择推广目标">
        <RadioCards
          value={d.goal}
          onChange={(v) => patch({ goal: v })}
          options={GOALS.map((g) => ({ value: g, label: g, desc: {
            '门店推广': '收集线索与门店访问',
            '团购套餐推广': '直接成交团购套餐',
            '商品推广': '推广零售商品',
            '直播间推广': '直播间引流与加热',
            '品牌曝光': '提升品牌同城曝光',
            '到店引流': '引导用户到店核销',
          }[g] }))}
          columns={3}
        />
      </Panel>

      <Panel title="选择推广商家" extra={<span className="text-[11px] text-ink-400">选择后自动带入行业与商品</span>}>
        <div className="flex items-center gap-2 mb-3">
          <select className="field w-[140px]" value={d.industry} onChange={(e) => patch({ industry: e.target.value as Industry, merchantId: '' })}>
            {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
          </select>
          <span className="text-[12px] text-ink-500">共 {MERCHANTS.filter((m) => m.industry === d.industry).length} 家可选商家</span>
        </div>
        <div className="grid grid-cols-3 gap-2 max-h-[300px] overflow-auto pr-1">
          {MERCHANTS.filter((m) => m.industry === d.industry).map((m) => (
            <button
              key={m.id}
              onClick={() => {
                const benchmark = INDUSTRY_BENCHMARK[m.industry]
                patch({
                  merchantId: m.id,
                  name: d.name || `${m.name} · ${d.goal}`,
                  targetCpa: Math.round(benchmark.avgTicket / 3.2),
                  targeting: {
                    ...d.targeting,
                    interests: benchmark.interestPool.slice(0, 3),
                    intents: ALL_INTENTS.slice(0, 2),
                  },
                })
              }}
              className={`text-left p-3 rounded border transition-colors ${d.merchantId === m.id ? 'border-brand-500 bg-brand-50/60' : 'border-line hover:border-[#c9cdd4]'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-medium text-ink-900 leading-5">{m.name}</span>
                {d.merchantId === m.id && <Check size={15} className="text-brand-500 shrink-0 mt-0.5" />}
              </div>
              <div className="text-[11px] text-ink-500 mt-1">{m.city} · {m.district} · 评分 {m.storeRating}</div>
              <div className="text-[11px] text-ink-500 mt-0.5 truncate">
                {m.products.map((p) => `${p.name} ¥${p.price}`).join(' / ')}
              </div>
              <div className="flex gap-1.5 mt-2 flex-wrap">
                <span className="tag bg-[#f2f3f5] text-ink-500">历史转化 {(m.historicalCvr * 100).toFixed(1)}%</span>
                <span className="tag bg-[#e8ffea] text-[#00a870]">评分 {m.storeRating}</span>
              </div>
            </button>
          ))}
        </div>
      </Panel>

      <Panel title="计划信息">
        <Field label="计划名称" required hint="建议包含商家、推广目标与日期，便于后续数据管理">
          <input className="field max-w-[560px]" placeholder="例如：蜀大侠国贸店·国庆团购套餐推广" value={d.name} onChange={(e) => patch({ name: e.target.value })} />
        </Field>
        <div className="mt-3 text-[12px] text-ink-500">
          当前商家：<span className="text-ink-900 font-medium">{merchant?.name ?? '未选择'}</span>
          {merchant && <span className="ml-3">主营商品毛利率 <span className="num">{fmtCompact(merchant.profitMargin * 100)}%</span></span>}
        </div>
      </Panel>
    </div>
  )
}

function StepTargeting({ d, patch }: { d: CampaignDraft; patch: (p: Partial<CampaignDraft>) => void }) {
  const p = d.targeting
  const tPatch = (v: Partial<Targeting>) => patch({ targeting: { ...p, ...v } })
  const province = d.regions[0]?.split('/')[0] ?? '广东省'
  const city = d.regions[0]?.split('/')[1] ?? getCities(province)[0]
  const cities = getCities(province)
  const districts = getDistricts(province, city)

  const toggleIn = (list: string[], v: string) => list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
  const toggleHour = (h: number) => tPatch({ activeHours: p.activeHours.includes(h) ? p.activeHours.filter((x) => x !== h) : [...p.activeHours, h] })

  return (
    <div className="space-y-4">
      <Panel title="推广地区" extra={<span className="text-[11px] text-ink-400">地域是本地推的核心定向</span>}>
        <div className="mb-3">
          <Segmented
            value={d.regionMode}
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
        {d.regionMode === 'nationwide' && (
          <div className="text-[12px] text-ink-500 bg-[#f7f8fa] rounded p-3">
            全国投放：系统将从全部可投放城市中选择流量，适合品牌曝光与多城市连锁商家。不同城市竞争程度不同，实际获客成本会有明显差异。
          </div>
        )}
        {d.regionMode === 'province' && (
          <div className="grid grid-cols-6 gap-2">
            {REGIONS.map((r) => (
              <label key={r.name} className={`flex items-center gap-1.5 text-[12px] px-2 py-1.5 rounded border cursor-pointer ${d.regions.includes(r.name) ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line'}`}>
                <input type="checkbox" className="w-3 h-3 accent-brand-500" checked={d.regions.includes(r.name)} onChange={() => patch({ regions: toggleIn(d.regions, r.name) })} />
                <span className="truncate">{r.name}</span>
              </label>
            ))}
          </div>
        )}
        {(d.regionMode === 'city' || d.regionMode === 'district') && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-ink-500 w-12">省份</span>
              <select className="field w-[180px]" value={province} onChange={(e) => {
                const pv = e.target.value
                const ct = getCities(pv)[0]
                patch({ regions: d.regionMode === 'district' ? [`${pv}/${ct}/${getDistricts(pv, ct)[0] ?? ''}`] : [`${pv}/${ct}`] })
              }}>
                {REGIONS.map((r) => <option key={r.name}>{r.name}</option>)}
              </select>
            </div>
            <div className="flex items-start gap-2 text-[12px]">
              <span className="text-ink-500 w-12 pt-1.5">城市</span>
              <div className="grid grid-cols-6 gap-1.5 flex-1">
                {cities.map((c) => {
                  const key = `${province}/${c}`
                  const on = d.regions.some((r) => r.startsWith(key))
                  return (
                    <button key={c} onClick={() => patch({ regions: on ? d.regions.filter((r) => !r.startsWith(key)) : [...d.regions, key] })}
                      className={`h-7 px-2 rounded border text-[12px] truncate ${on ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line hover:border-[#c9cdd4]'}`}>{c}</button>
                  )
                })}
              </div>
            </div>
            {d.regionMode === 'district' && (
              <div className="flex items-start gap-2 text-[12px]">
                <span className="text-ink-500 w-12 pt-1.5">区县</span>
                <div className="grid grid-cols-6 gap-1.5 flex-1">
                  {districts.map((di) => {
                    const key = `${province}/${city}/${di}`
                    return (
                      <button key={di} onClick={() => patch({ regions: d.regions.includes(key) ? d.regions.filter((r) => r !== key) : [...d.regions, key] })}
                        className={`h-7 px-2 rounded border text-[12px] truncate ${d.regions.includes(key) ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line hover:border-[#c9cdd4]'}`}>{di}</button>
                    )
                  })}
                </div>
              </div>
            )}
            <div className="text-[11px] text-ink-400">已选 {d.regions.length} 个地区</div>
          </div>
        )}
      </Panel>

      <Panel title="人群定向">
        <div className="grid grid-cols-2 gap-x-8 gap-y-4">
          <div>
            <label className="label">年龄范围</label>
            <div className="flex items-center gap-2">
              <input type="number" min={18} max={65} className="field w-20" value={p.ageMin} onChange={(e) => tPatch({ ageMin: Number(e.target.value) })} />
              <span className="text-ink-400">至</span>
              <input type="number" min={18} max={65} className="field w-20" value={p.ageMax} onChange={(e) => tPatch({ ageMax: Number(e.target.value) })} />
              <span className="text-[11px] text-ink-400">岁</span>
            </div>
          </div>
          <div>
            <label className="label">性别</label>
            <Segmented value={p.gender} onChange={(v) => tPatch({ gender: v })} options={[{ label: '不限', value: '不限' }, { label: '男', value: '男' }, { label: '女', value: '女' }]} />
          </div>
          <div>
            <label className="label">消费能力</label>
            <Segmented value={p.consumption} onChange={(v) => tPatch({ consumption: v })} options={[{ label: '不限', value: '不限' }, { label: '高', value: '高' }, { label: '中', value: '中' }, { label: '低', value: '低' }]} />
          </div>
          <div>
            <label className="label">门店辐射半径</label>
            <div className="flex items-center gap-2">
              <input type="range" min={1} max={30} className="flex-1 accent-brand-500" value={p.radiusKm} onChange={(e) => tPatch({ radiusKm: Number(e.target.value) })} />
              <span className="text-[12px] num w-14">{p.radiusKm} km</span>
            </div>
          </div>
          <div className="col-span-2">
            <label className="label">兴趣标签<span className="text-ink-400 ml-2">（与行业匹配度越高，人群越精准）</span></label>
            <div className="flex flex-wrap gap-2">
              {ALL_INTERESTS.map((tag) => (
                <button key={tag} onClick={() => tPatch({ interests: toggleIn(p.interests, tag) })}
                  className={`px-2.5 h-7 rounded-full border text-[12px] ${p.interests.includes(tag) ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line text-ink-500 hover:border-[#c9cdd4]'}`}>
                  {tag}
                </button>
              ))}
            </div>
          </div>
          <div className="col-span-2">
            <label className="label">消费意向</label>
            <div className="flex flex-wrap gap-2">
              {ALL_INTENTS.map((tag) => (
                <button key={tag} onClick={() => tPatch({ intents: toggleIn(p.intents, tag) })}
                  className={`px-2.5 h-7 rounded-full border text-[12px] ${p.intents.includes(tag) ? 'border-brand-500 bg-brand-50 text-brand-500' : 'border-line text-ink-500 hover:border-[#c9cdd4]'}`}>
                  {tag}
                </button>
              ))}
            </div>
          </div>
          <div className="col-span-2">
            <CheckBox checked={p.customAudience} label="启用自定义人群包（提升定向精准度，缩小覆盖面）" onChange={(v) => tPatch({ customAudience: v })} />
          </div>
        </div>
      </Panel>

      <Panel title="活跃时段" extra={<span className="text-[11px] text-ink-400">已选 {p.activeHours.length} / 24 小时</span>}>
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 24 }, (_, h) => (
            <button key={h} onClick={() => toggleHour(h)}
              className={`w-[52px] h-8 rounded text-[12px] num border ${p.activeHours.includes(h) ? 'bg-brand-500 border-brand-500 text-white' : 'border-line text-ink-500 hover:border-[#c9cdd4]'}`}>
              {String(h).padStart(2, '0')}:00
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button className="btn-default h-7" onClick={() => tPatch({ activeHours: Array.from({ length: 24 }, (_, i) => i) })}>全选</button>
          <button className="btn-default h-7" onClick={() => tPatch({ activeHours: INDUSTRY_BENCHMARK[d.industry].peakHours })}>仅行业高峰时段</button>
          <button className="btn-default h-7" onClick={() => tPatch({ activeHours: [] })}>清空</button>
        </div>
      </Panel>
    </div>
  )
}

function StepCreative({ d, patch }: { d: CampaignDraft; patch: (p: Partial<CampaignDraft>) => void }) {
  const [showAll, setShowAll] = useState(false)
  const list = showAll ? CREATIVES : creativesFor(d.industry)
  const toggle = (id: string) => {
    if (d.creativeIds.includes(id)) patch({ creativeIds: d.creativeIds.filter((x) => x !== id) })
    else if (d.creativeIds.length < 3) patch({ creativeIds: [...d.creativeIds, id] })
  }
  return (
    <div className="space-y-4">
      <Panel title="选择广告素材" extra={<>
        <CheckBox checked={showAll} label="显示全部行业素材" onChange={setShowAll} />
        <span className="text-[11px] text-ink-400 ml-2">已选 {d.creativeIds.length}/3</span>
      </>}>
        <div className="grid grid-cols-4 gap-3">
          {list.map((c) => {
            const on = d.creativeIds.includes(c.id)
            return (
              <button key={c.id} onClick={() => toggle(c.id)} className={`text-left rounded border overflow-hidden transition-colors ${on ? 'border-brand-500 ring-1 ring-brand-500/20' : 'border-line hover:border-[#c9cdd4]'}`}>
                <div className="h-[92px] relative flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${c.tint}22, ${c.tint}99)` }}>
                  <div className="w-12 h-12 rounded-full bg-white/80 flex items-center justify-center text-white shadow-sm">
                    {c.type === 'video' ? <Video size={20} color={c.tint} /> : <ImageIcon size={20} color={c.tint} />}
                  </div>
                  <span className="absolute bottom-1.5 right-1.5 text-[10px] bg-black/45 text-white px-1.5 py-0.5 rounded">{c.duration}</span>
                  {on && <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-brand-500 text-white flex items-center justify-center"><Check size={12} /></span>}
                </div>
                <div className="p-2.5">
                  <div className="text-[12px] font-medium text-ink-900 truncate">{c.name}</div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[10px] text-ink-400">{c.type === 'video' ? '视频' : '图片'}</span>
                    <span className={`tag ${c.quality >= 0.88 ? 'bg-[#e8ffea] text-[#00a870]' : 'bg-[#f2f3f5] text-ink-500'}`}>质量 {(c.quality * 100).toFixed(0)}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex items-start gap-2 p-3 rounded bg-[#f7f8fa] text-[11px] text-ink-500 leading-5">
          <Info size={14} className="shrink-0 mt-0.5" />
          素材质量与基础点击率会直接进入竞价质量分与点击率计算。低质量素材即使提高出价，也难以获得理想转化成本。
        </div>
      </Panel>
    </div>
  )
}

function StepBudget({ d, patch, simDate }: { d: CampaignDraft; patch: (p: Partial<CampaignDraft>) => void; simDate: string }) {
  const city = d.regions[0]?.split('/')[1]
  const range = suggestBidRange(d.industry, city)
  const benchmark = INDUSTRY_BENCHMARK[d.industry]
  return (
    <div className="space-y-4">
      <Panel title="投放排期">
        <div className="grid grid-cols-3 gap-4">
          <Field label="开始日期" required>
            <input type="date" className="field" value={d.startDate} min={simDate} onChange={(e) => patch({ startDate: e.target.value })} />
          </Field>
          <Field label="结束日期" required>
            <input type="date" className="field" value={d.endDate} min={d.startDate} onChange={(e) => patch({ endDate: e.target.value })} />
          </Field>
          <Field label="预算分配方式">
            <select className="field" value={d.budgetMode} onChange={(e) => patch({ budgetMode: e.target.value as CampaignDraft['budgetMode'] })}>
              <option value="uniform">全天均匀分配</option>
              <option value="peak">高峰时段集中分配</option>
            </select>
          </Field>
        </div>
      </Panel>

      <Panel title="预算设置" extra={<span className="text-[11px] text-ink-400">资金按实际消耗扣减，预算为投放上限</span>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="日预算" required hint={`当前账户可用余额 ${fmtMoney(useSimStore.getState().account.balance)}`}>
            <div className="relative">
              <span className="absolute left-2.5 top-1.5 text-[13px] text-ink-500">¥</span>
              <input type="number" min={100} step={1000} className="field pl-7" value={d.dailyBudget} onChange={(e) => patch({ dailyBudget: Number(e.target.value) })} />
            </div>
          </Field>
          <Field label="总预算" required hint="总预算耗尽后计划自动结束">
            <div className="relative">
              <span className="absolute left-2.5 top-1.5 text-[13px] text-ink-500">¥</span>
              <input type="number" min={d.dailyBudget} step={10000} className="field pl-7" value={d.totalBudget} onChange={(e) => patch({ totalBudget: Number(e.target.value) })} />
            </div>
          </Field>
        </div>
        <div className="flex gap-2 mt-3">
          {[100000, 500000, 2000000, 10000000].map((v) => (
            <button key={v} className="btn-default h-7" onClick={() => patch({ dailyBudget: v, totalBudget: Math.max(d.totalBudget, v * 20) })}>日预算 {fmtCompact(v)}</button>
          ))}
        </div>
      </Panel>

      <Panel title="出价策略">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">出价方式</label>
            <RadioCards
              value={d.bidType}
              onChange={(v) => patch({ bidType: v })}
              options={[
                { value: 'auto', label: '智能出价', desc: '系统按目标转化成本自动调节点击出价' },
                { value: 'manual', label: '手动出价', desc: '自定义点击出价，成本更可控' },
              ]}
              columns={2}
            />
          </div>
          <div className="space-y-4">
            {d.bidType === 'auto' ? (
              <Field label="目标转化成本" hint={`行业参考 ¥${Math.round(benchmark.avgTicket / 3.2)} 附近，出价过低将难以获得流量`}>
                <div className="relative">
                  <span className="absolute left-2.5 top-1.5 text-[13px] text-ink-500">¥</span>
                  <input type="number" min={1} className="field pl-7" value={d.targetCpa} onChange={(e) => patch({ targetCpa: Number(e.target.value) })} />
                </div>
              </Field>
            ) : (
              <Field label="点击出价" hint={`系统建议区间 ¥${range[0]} - ¥${range[1]}`}>
                <div className="relative">
                  <span className="absolute left-2.5 top-1.5 text-[13px] text-ink-500">¥</span>
                  <input type="number" min={0.1} step={0.1} className="field pl-7" value={d.bidAmount} onChange={(e) => patch({ bidAmount: Number(e.target.value) })} />
                </div>
              </Field>
            )}
            <div className="p-3 rounded bg-[#f7f8fa] text-[11px] text-ink-500 leading-5">
              出价越高，竞价胜率越大，但点击成本同步上升。质量分（素材 + 人群 + 商家评分）同样会影响最终拿量能力与成本。
            </div>
          </div>
        </div>
      </Panel>
    </div>
  )
}

function StepConfirm({ d }: { d: CampaignDraft }) {
  const merchant = MERCHANTS.find((m) => m.id === d.merchantId)
  const rows: [string, string][] = [
    ['推广目标', d.goal],
    ['推广商家', merchant?.name ?? '-'],
    ['推广行业', d.industry],
    ['推广地区', d.regionMode === 'nationwide' ? '全国' : d.regions.join('、').replace(/\//g, ' · ') || '-'],
    ['目标人群', `${d.targeting.ageMin}-${d.targeting.ageMax}岁 · ${d.targeting.gender} · ${d.targeting.consumption}消费力 · ${d.targeting.interests.length}个兴趣标签`],
    ['投放时段', `${d.targeting.activeHours.length} 小时/天`],
    ['投放日期', `${d.startDate} 至 ${d.endDate}`],
    ['预算', `日预算 ${fmtMoney(d.dailyBudget)} · 总预算 ${fmtMoney(d.totalBudget)}`],
    ['出价', d.bidType === 'auto' ? `智能出价 · 目标转化成本 ¥${d.targetCpa}` : `手动出价 · ¥${d.bidAmount}/点击`],
    ['素材', `${d.creativeIds.length} 个：${d.creativeIds.map((id) => CREATIVES.find((c) => c.id === id)?.name).join('、')}`],
  ]
  return (
    <div className="space-y-4">
      <Panel title="计划信息确认">
        <div className="text-[16px] font-semibold text-ink-900 mb-4">{d.name || '未命名计划'}</div>
        <table className="w-full text-[13px]">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-b border-line last:border-0">
                <td className="py-2.5 w-[130px] text-ink-500">{k}</td>
                <td className="py-2.5 text-ink-900">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <div className="flex items-start gap-2 p-3 rounded border border-[#b8d0ff] bg-[#f2f7ff] text-[12px] text-ink-700 leading-6">
        <Info size={15} className="shrink-0 mt-0.5 text-brand-500" />
        提交后计划立即进入待投放状态。启动投放引擎后，系统将按小时模拟竞价、消耗、点击、咨询、下单、支付、核销，并实时更新账户余额与财务流水。所有数据均为本地模拟，不产生真实广告消费。
      </div>
    </div>
  )
}

export default function CreateCampaign() {
  const simDate = dateKey(useSimStore((s) => s.lastTick))
  const createCampaign = useSimStore((s) => s.createCampaign)
  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)
  const askConfirm = useUiStore((s) => s.askConfirm)
  const presetMerchantId = useUiStore((s) => s.presetMerchantId)
  const setPresetMerchant = useUiStore((s) => s.setPresetMerchant)
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<CampaignDraft>(() => defaultDraft(simDate, presetMerchantId))

  useEffect(() => { if (presetMerchantId) setPresetMerchant(null) }, [presetMerchantId, setPresetMerchant])

  const patch = (p: Partial<CampaignDraft>) => setDraft((d) => ({ ...d, ...p }))
  const errors = useMemo(() => {
    const e: string[] = []
    if (!draft.name.trim()) e.push('请填写计划名称')
    if (!draft.merchantId) e.push('请选择推广商家')
    if (!draft.creativeIds.length) e.push('请至少选择 1 个广告素材')
    if (draft.dailyBudget <= 0) e.push('日预算必须大于 0')
    if (draft.totalBudget < draft.dailyBudget) e.push('总预算不能小于日预算')
    if (draft.targeting.activeHours.length === 0) e.push('请至少选择 1 个投放时段')
    if (draft.regionMode !== 'nationwide' && draft.regions.length === 0) e.push('请选择推广地区')
    return e
  }, [draft])

  const submit = () => {
    if (errors.length) { showToast(errors[0], 'error'); return }
    askConfirm({
      title: '确认创建推广计划',
      message: `计划「${draft.name}」将创建并进入投放序列。\n日预算 ${fmtMoney(draft.dailyBudget)}，总预算 ${fmtMoney(draft.totalBudget)}。`,
      confirmText: '确认提交',
      onConfirm: () => {
        const id = createCampaign(draft)
        showToast('推广计划创建成功')
        navigate('detail', id)
      },
    })
  }

  return (
    <div className="space-y-3">
      <Breadcrumb items={[{ label: '推广管理', onClick: () => navigate('campaigns') }, { label: '创建推广计划' }]} />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold text-ink-900">创建推广计划</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">按步骤完成推广目标、定向、素材与出价设置</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="btn-default" onClick={() => navigate('campaigns')}>取消</button>
        </div>
      </div>

      <div className="panel flex">
        <div className="w-[190px] border-r border-line py-4 shrink-0">
          {STEPS.map((s, i) => (
            <button
              key={s}
              onClick={() => setStep(i)}
              className={`w-full h-11 flex items-center gap-3 px-4 text-[13px] ${step === i ? 'bg-brand-50 text-brand-500 font-medium border-r-2 border-brand-500' : 'text-ink-500 hover:bg-[#f7f8fa]'}`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${i < step ? 'bg-[#00a870] text-white' : step === i ? 'bg-brand-500 text-white' : 'bg-[#f2f3f5] text-ink-400'}`}>
                {i < step ? <Check size={12} /> : i + 1}
              </span>
              {s}
            </button>
          ))}
          <div className="mt-6 px-4 text-[11px] text-ink-400 leading-5">
            所有设置均可实时影响后续竞价与转化结果。创建后仍可在计划详情中调整预算、出价与定向。
          </div>
        </div>

        <div className="flex-1 p-5 min-w-0">
          {step === 0 && <StepGoal d={draft} set={setDraft} patch={patch} />}
          {step === 1 && <StepTargeting d={draft} patch={patch} />}
          {step === 2 && <StepCreative d={draft} patch={patch} />}
          {step === 3 && <StepBudget d={draft} patch={patch} simDate={simDate} />}
          {step === 4 && <StepConfirm d={draft} />}

          <div className="flex items-center justify-between mt-5 pt-4 border-t border-line">
            <div className="text-[12px] text-ink-400">
              {errors.length > 0 && step === 4 ? `还有 ${errors.length} 项待完善：${errors[0]}` : `第 ${step + 1} / ${STEPS.length} 步`}
            </div>
            <div className="flex gap-2">
              {step > 0 && <button className="btn-default" onClick={() => setStep(step - 1)}><ChevronLeft size={14} />上一步</button>}
              {step < 4 ? (
                <button className="btn-primary" onClick={() => setStep(step + 1)}>下一步<ChevronRight size={14} /></button>
              ) : (
                <button className="btn-primary" onClick={submit}>提交并创建计划</button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
