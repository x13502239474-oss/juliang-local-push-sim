import type { Campaign, SimState, Suggestion, SuggestionType } from '@/types'
import { getMerchant } from '@/data/merchants'
import { INDUSTRY_BENCHMARK } from '@/data/benchmarks'
import { safeDiv } from '@/utils/format'
import { dateKey } from '@/utils/date'
import { targetingPrecision } from './simulation'

interface Rule {
  type: SuggestionType
  severity: Suggestion['severity']
  test: (c: Campaign, state: SimState) => boolean
  title: (c: Campaign) => string
  detail: (c: Campaign, state: SimState) => string
  patch: (c: Campaign) => Suggestion['patch']
}

const RULES: Rule[] = [
  {
    type: 'low_ctr', severity: 'medium',
    test: (c) => safeDiv(c.metrics.clicks, c.metrics.impressions) < 0.014,
    title: () => '点击率偏低，建议更换素材',
    detail: (c) => {
      const ctr = safeDiv(c.metrics.clicks, c.metrics.impressions)
      return `当前点击率 ${(ctr * 100).toFixed(2)}%，低于健康区间。现有素材吸引力不足，建议替换为点击率更高的视频素材或补充前 3 秒钩子。`
    },
    patch: () => ({}),
  },
  {
    type: 'high_cpc', severity: 'medium',
    test: (c) => safeDiv(c.metrics.spend, c.metrics.clicks) > INDUSTRY_BENCHMARK[c.industry].cpcBase * 1.55,
    title: () => '点击成本过高，建议下调出价',
    detail: (c) => {
      const cpc = safeDiv(c.metrics.spend, c.metrics.clicks)
      const target = INDUSTRY_BENCHMARK[c.industry].cpcBase * 1.15
      return `当前 CPC ¥${cpc.toFixed(2)}，行业基准 ¥${INDUSTRY_BENCHMARK[c.industry].cpcBase.toFixed(2)}。建议将出价下调至 ¥${target.toFixed(2)} 附近以控制获客成本。`
    },
    patch: (c) => ({ bidAmount: Number((c.bidAmount * 0.82).toFixed(2)), bidType: 'manual' }),
  },
  {
    type: 'low_cvr', severity: 'high',
    test: (c) => c.metrics.clicks > 100 && safeDiv(c.metrics.orders, c.metrics.clicks) < INDUSTRY_BENCHMARK[c.industry].baseCvr * 0.5,
    title: () => '下单转化率偏低，建议优化人群或商品',
    detail: (c) => {
      const cvr = safeDiv(c.metrics.orders, c.metrics.clicks)
      const merchant = getMerchant(c.merchantId)
      return `点击→下单转化率 ${(cvr * 100).toFixed(2)}%，低于${merchant?.name ?? '该商家'}历史水平。建议收紧年龄/兴趣定向，或改用吸引力更强的团购套餐。`
    },
    patch: () => ({}),
  },
  {
    type: 'low_roi', severity: 'high',
    test: (c) => c.metrics.spend > 8000 && safeDiv(c.metrics.transactionAmount, c.metrics.spend) < 2.2,
    title: () => 'ROI 持续偏低，建议暂停计划',
    detail: (c) => {
      const roi = safeDiv(c.metrics.transactionAmount, c.metrics.spend)
      return `累计 ROI ${roi.toFixed(2)}，低于盈亏平衡区间。该计划已消耗 ¥${c.metrics.spend.toFixed(0)}，继续投放将扩大亏损，建议暂停后重新搭建。`
    },
    patch: () => ({ status: 'paused' }),
  },
  {
    type: 'fast_spend', severity: 'medium',
    test: (c, state) => {
      const today = (state.dailyCampaignMetrics ?? [])
        .filter((m) => m.campaignId === c.id && m.date === dateKey(state.lastTick))
        .reduce((s, m) => s + m.spend, 0)
      return c.status === 'active' && today > c.dailyBudget * 0.72 && new Date(state.lastTick).getHours() < 18
    },
    title: () => '预算消耗过快，建议下调日预算',
    detail: (c) => `当前日预算 ¥${c.dailyBudget.toLocaleString('zh-CN')} 在今日较早时段已消耗超过 72%，可能错过晚间高峰。建议下调预算或切换为高峰集中分配。`,
    patch: (c) => ({ dailyBudget: Math.round(c.dailyBudget * 0.7) }),
  },
  {
    type: 'region_roi', severity: 'low',
    test: (c) => c.regionMode === 'nationwide' && c.metrics.spend > 15000 && safeDiv(c.metrics.transactionAmount, c.metrics.spend) > 3.5,
    title: () => '整体表现良好，建议聚焦高潜地区',
    detail: (c) => `当前计划 ROI ${safeDiv(c.metrics.transactionAmount, c.metrics.spend).toFixed(2)}，全国投放已跑出正向模型。建议将地区收敛至一线及新一线城市，并适度提高日预算。`,
    patch: (c) => ({ dailyBudget: Math.round(c.dailyBudget * 1.25) }),
  },
  {
    type: 'hour_roi', severity: 'low',
    test: (c) => c.targeting.activeHours.length < 20 && safeDiv(c.metrics.orders, c.metrics.clicks) > INDUSTRY_BENCHMARK[c.industry].baseCvr * 1.15,
    title: () => '转化表现优秀，建议延长投放时段',
    detail: () => `当前时段投放的转化效率高于行业均值。建议开放更多时段，扩大优质流量的覆盖范围。`,
    patch: () => ({}),
  },
]

export function generateSuggestions(state: SimState): Suggestion[] {
  const out: Suggestion[] = []
  const existing = new Set(
    state.suggestions
      .filter((s) => s.status === 'pending')
      .map((s) => `${s.campaignId}:${s.type}`),
  )

  for (const c of state.campaigns) {
    if (c.status !== 'active') continue
    if (c.metrics.clicks < 60) continue
    for (const rule of RULES) {
      const key = `${c.id}:${rule.type}`
      if (existing.has(key)) continue
      if (!rule.test(c, state)) continue
      out.push({
        id: `sg-${c.id}-${rule.type}-${state.lastTick}`,
        campaignId: c.id,
        type: rule.type,
        severity: rule.severity,
        title: rule.title(c),
        detail: rule.detail(c, state),
        patch: rule.patch(c),
        createdAt: state.lastTick,
        status: 'pending',
      })
    }
  }
  return out
}

export function precisionLabel(c: Campaign): string {
  const p = targetingPrecision(c)
  if (p >= 1.0) return '高'
  if (p >= 0.78) return '中高'
  if (p >= 0.62) return '中'
  return '低'
}
