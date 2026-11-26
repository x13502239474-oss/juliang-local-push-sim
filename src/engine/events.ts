import type { Industry, MarketEvent, EventType } from '@/types'
import { INDUSTRIES } from '@/types'
import { INDUSTRY_BENCHMARK } from '@/data/benchmarks'
import { HOUR_MS } from '@/utils/date'

interface EventTemplate {
  name: string
  description: string
  type: EventType
  duration: number
  build: () => Partial<MarketEvent>
}

const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]
const rand = (a: number, b: number) => a + Math.random() * (b - a)

const TEMPLATES: EventTemplate[] = [
  {
    name: '周末出游高峰', type: 'holiday', duration: 24,
    description: '周末出行需求集中释放，酒店民宿与旅游景区流量与转化同步走高。',
    build: () => ({ industries: ['酒店民宿', '旅游景区', '休闲娱乐'], cities: [], demandFactor: rand(1.25, 1.55), cpcFactor: rand(1.05, 1.18), conversionFactor: rand(1.05, 1.15) }),
  },
  {
    name: '平台大促节点', type: 'holiday', duration: 18,
    description: '平台发起本地生活大促，整体流量上涨，同时竞价成本上升。',
    build: () => ({ industries: [], cities: [], demandFactor: rand(1.2, 1.45), cpcFactor: rand(1.12, 1.28), ctrFactor: rand(1.05, 1.12) }),
  },
  {
    name: '餐饮行业爆单', type: 'industry_boom', duration: 20,
    description: '本地美食内容集中爆发，餐饮行业点击率和转化率显著提升。',
    build: () => ({ industries: ['餐饮美食'], cities: [], demandFactor: rand(1.2, 1.4), ctrFactor: rand(1.1, 1.2), conversionFactor: rand(1.08, 1.18) }),
  },
  {
    name: '头部代理加价抢量', type: 'bid_war', duration: 12,
    description: '头部广告代理公司大幅提高出价，核心城市流量成本快速抬升。',
    build: () => ({ industries: [], cities: ['北京市', '上海市', '深圳市', '广州市', '杭州市', '成都市'], cpcFactor: rand(1.3, 1.6), demandFactor: 1 }),
  },
  {
    name: '素材疲劳期', type: 'creative_fatigue', duration: 16,
    description: '平台用户对当前素材产生疲劳，整体点击率出现下滑。',
    build: () => ({ industries: [], cities: [], ctrFactor: rand(0.72, 0.85), conversionFactor: rand(0.9, 0.97) }),
  },
  {
    name: '商家临时追加预算', type: 'budget_change', duration: 14,
    description: '部分商家临时追加推广预算，竞争热度上升但成交机会增多。',
    build: () => ({ industries: pick(INDUSTRIES) ? [pick(INDUSTRIES)] : [], cities: [], demandFactor: rand(1.1, 1.25), cpcFactor: rand(1.06, 1.15) }),
  },
  {
    name: '区域流量异常', type: 'traffic_anomaly', duration: 8,
    description: '部分地区网络与内容分发异常，流量与转化短时下滑。',
    build: () => ({ industries: [], cities: [pick(['武汉市', '西安市', '郑州市', '长沙市', '青岛市'])], demandFactor: rand(0.55, 0.75), ctrFactor: rand(0.8, 0.9) }),
  },
  {
    name: '平台流量成本上调', type: 'platform_cost', duration: 36,
    description: '平台整体竞价底价上调，所有行业点击成本抬升。',
    build: () => ({ industries: [], cities: [], cpcFactor: rand(1.15, 1.3) }),
  },
  {
    name: '美业旺季到来', type: 'industry_boom', duration: 22,
    description: '医美与美发需求进入旺季，高客单转化表现改善。',
    build: () => ({ industries: ['美容美发'], cities: [], demandFactor: rand(1.18, 1.35), conversionFactor: rand(1.1, 1.22) }),
  },
  {
    name: '教育培训咨询升温', type: 'industry_boom', duration: 24,
    description: '开学季与考试季叠加，教育培训线索需求明显增加。',
    build: () => ({ industries: ['教育培训'], cities: [], demandFactor: rand(1.2, 1.38), conversionFactor: rand(1.05, 1.15), cpcFactor: rand(1.08, 1.18) }),
  },
]

export function activeEvents(events: MarketEvent[], simTime: number): MarketEvent[] {
  return events.filter((e) => simTime >= e.startedAt && simTime < e.startedAt + e.durationMs)
}

export function maybeGenerateEvent(existing: MarketEvent[], simTime: number): MarketEvent | null {
  const active = activeEvents(existing, simTime)
  if (active.length >= 3) return null
  if (Math.random() > 0.13) return null

  const template = pick(TEMPLATES)
  const build = template.build()
  return {
    id: `ev-${simTime}-${Math.random().toString(36).slice(2, 6)}`,
    name: template.name,
    description: template.description,
    type: template.type,
    industries: build.industries ?? [],
    cities: build.cities ?? [],
    cpcFactor: build.cpcFactor ?? 1,
    ctrFactor: build.ctrFactor ?? 1,
    conversionFactor: build.conversionFactor ?? 1,
    demandFactor: build.demandFactor ?? 1,
    startedAt: simTime,
    durationMs: template.duration * HOUR_MS,
  }
}

export function eventMatches(event: MarketEvent, industry: Industry, city: string): boolean {
  const industryOk = event.industries.length === 0 || event.industries.includes(industry)
  const cityOk = event.cities.length === 0 || event.cities.includes(city)
  return industryOk && cityOk
}

export function eventSummary(e: MarketEvent): string {
  const parts: string[] = []
  if (e.cpcFactor !== 1) parts.push(`竞价成本 ×${e.cpcFactor.toFixed(2)}`)
  if (e.ctrFactor !== 1) parts.push(`点击率 ×${e.ctrFactor.toFixed(2)}`)
  if (e.conversionFactor !== 1) parts.push(`转化率 ×${e.conversionFactor.toFixed(2)}`)
  if (e.demandFactor !== 1) parts.push(`流量需求 ×${e.demandFactor.toFixed(2)}`)
  return parts.join(' · ') || '市场情绪变化'
}

export { INDUSTRY_BENCHMARK }
