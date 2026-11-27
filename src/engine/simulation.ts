import type { Campaign, Goal, MarketEvent, Metrics, SimState } from '@/types'
import { getMerchant } from '@/data/merchants'
import { getCreative } from '@/data/creatives'
import { REGIONS, getCities } from '@/data/regions'
import {
  INDUSTRY_BENCHMARK, getCityBenchmark, MONTH_DEMAND,
  GENDER_FACTOR, CONSUMPTION_FACTOR,
} from '@/data/benchmarks'
import { activeEvents, eventMatches, maybeGenerateEvent } from './events'
import { dateKey, hourOf, dayOfWeek, monthOf } from '@/utils/date'

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))
const rand = (a: number, b: number) => a + Math.random() * (b - a)

const ALL_CITIES = REGIONS.flatMap((p) => p.cities.map((c) => c.name))

/** 不同营销目标对应的真实投放特征系数 */
const GOAL_FACTORS: Record<Goal, { traffic: number; ctr: number; cvr: number; consult: number; ticket: number }> = {
  '团购套餐推广': { traffic: 1.0, ctr: 1.0, cvr: 1.08, consult: 1.0, ticket: 1.0 },
  '门店推广': { traffic: 1.05, ctr: 0.96, cvr: 0.95, consult: 1.2, ticket: 0.96 },
  '商品推广': { traffic: 0.96, ctr: 1.04, cvr: 1.05, consult: 0.92, ticket: 1.06 },
  '直播间推广': { traffic: 1.22, ctr: 1.12, cvr: 0.92, consult: 1.05, ticket: 0.94 },
  '短视频推广': { traffic: 1.28, ctr: 1.08, cvr: 0.85, consult: 0.9, ticket: 0.9 },
  '获取线索': { traffic: 0.9, ctr: 0.92, cvr: 0.88, consult: 1.38, ticket: 1.18 },
  '品牌曝光': { traffic: 1.35, ctr: 0.88, cvr: 0.72, consult: 0.82, ticket: 0.92 },
  '到店引流': { traffic: 1.02, ctr: 0.98, cvr: 1.02, consult: 1.12, ticket: 0.98 },
}

export const emptyMetrics = (): Metrics => ({
  impressions: 0, clicks: 0, consultations: 0, orders: 0, payments: 0,
  fulfillments: 0, spend: 0, transactionAmount: 0,
})

export interface CampaignTickResult {
  campaignId: string
  spend: number
  gmv: number
  settlement: number
  agencyFee: number
  operatingCost: number
  metrics: Metrics
  winRate: number
  cpc: number
  ctr: number
  city: string
  hitDailyCap: boolean
  hitTotalCap: boolean
}

export interface TickTotals {
  spend: number
  gmv: number
  settlement: number
  agencyFee: number
  operatingCost: number
  impressions: number
  clicks: number
  consultations: number
  orders: number
  payments: number
  fulfillments: number
}

export interface TickOutcome {
  simTime: number
  date: string
  hour: number
  results: CampaignTickResult[]
  totals: TickTotals
  newEvent: MarketEvent | null
}

export interface SimContext {
  state: SimState
  simTime: number
  todaySpentMap: Record<string, number>
}

/** 人群定向精准度：兴趣/意图/年龄/性别/消费力/半径/人群包共同决定 */
export function targetingPrecision(campaign: Campaign): number {
  const t = campaign.targeting
  const pool = INDUSTRY_BENCHMARK[campaign.industry].interestPool
  const matched = t.interests.filter((i) => pool.includes(i)).length
  let p = 0.44
  if (t.interests.length) p += (matched / t.interests.length) * 0.22
  if (t.intents.length) p += Math.min(t.intents.length / 4, 1) * 0.12
  if (t.gender !== '不限') p += 0.06
  if (t.consumption !== '不限') p += 0.06
  p += clamp((42 - (t.ageMax - t.ageMin)) / 42, 0, 1) * 0.08
  p += clamp((30 - t.radiusKm) / 30, 0, 1) * 0.06
  if (t.customAudience) p += 0.08
  const merchant = getMerchant(campaign.merchantId)
  if (merchant) p += (merchant.storeRating - 4.5) * 0.04
  return clamp(p, 0.4, 1.28)
}

function resolveCities(campaign: Campaign): string[] {
  if (campaign.regionMode === 'nationwide') return ALL_CITIES
  if (campaign.regionMode === 'province') {
    return campaign.regions.flatMap((r) => getCities(r))
  }
  return campaign.regions.map((r) => r.split('/')[1]).filter(Boolean)
}

interface CampaignHourParams {
  campaign: Campaign
  state: SimState
  simTime: number
  date: string
  hour: number
  dow: number
  month: number
  events: MarketEvent[]
  todaySpent: number
}

function simulateCampaignHour(p: CampaignHourParams): CampaignTickResult | null {
  const { campaign: c, state, hour, dow, month, events, todaySpent, date } = p
  if (c.status !== 'active') return null
  if (date < c.startDate || date > c.endDate) return null
  if (!c.targeting.activeHours.includes(hour)) return null

  const merchant = getMerchant(c.merchantId)
  if (!merchant) return null
  const creatives = c.creativeIds.map((id) => getCreative(id)).filter((x): x is NonNullable<typeof x> => Boolean(x))
  const creative = creatives[0]
  const ib = INDUSTRY_BENCHMARK[c.industry]
  const gf = GOAL_FACTORS[c.goal] ?? GOAL_FACTORS['团购套餐推广']

  const cities = resolveCities(c)
  if (!cities.length) return null
  const city = cities[Math.floor(Math.random() * cities.length)]
  const cb = getCityBenchmark(city)

  // 经营事件影响（行业与地区双重匹配）
  let cpcEvent = 1, ctrEvent = 1, cvrEvent = 1, demandEvent = 1
  for (const e of events) {
    if (!eventMatches(e, c.industry, city)) continue
    cpcEvent *= e.cpcFactor
    ctrEvent *= e.ctrFactor
    cvrEvent *= e.conversionFactor
    demandEvent *= e.demandFactor
  }

  // 定向过窄导致的流量受限系数（区县/小半径/极窄年龄）
  const ageSpan = Math.max(1, c.targeting.ageMax - c.targeting.ageMin)
  const narrowFactor =
    (c.regionMode === 'district' ? 0.72 : 1) *
    (c.targeting.radiusKm <= 3 ? 0.82 : 1) *
    (ageSpan < 10 ? 0.78 : 1)

  const peak = ib.peakHours.includes(hour)
  const hourTraffic = peak ? 1.62 : hour >= 8 && hour <= 22 ? 0.86 : 0.3
  const weekendBoost = dow === 0 || dow === 6 ? ib.weekendBoost : 1
  const seasonal = MONTH_DEMAND[month]?.[c.industry] ?? 1
  const trafficPool = 24000 * cb.traffic * ib.competition * hourTraffic * weekendBoost * seasonal * demandEvent * gf.traffic * narrowFactor

  const precision = targetingPrecision(c)
  const avgCreativeQuality = creatives.length
    ? creatives.reduce((s, x) => s + x.quality, 0) / creatives.length
    : (creative?.quality ?? 0.7)
  const creativeCtr = creatives.length
    ? creatives.reduce((s, x) => s + x.ctrBase, 0) / creatives.length
    : (creative?.ctrBase ?? ib.baseCtr)
  const appeal = creative?.appeal ?? 1

  // 低 CTR 创意持续投放会产生效率衰减
  const ctrDecay = clamp(1 - (c.lowCtrStreak ?? 0) * 0.035, 0.72, 1)

  // 出价：手动直接取设定值；自动按目标转化成本与成本控制模式反推点击出价
  const marketCpc = ib.cpcBase * cb.cpcFactor * cpcEvent
  const controlMult = c.costControl === 'strict' ? 0.88 : c.costControl === 'max_conversion' ? 1.15 : 1.0
  const bidAmount = c.bidType === 'manual'
    ? c.bidAmount
    : clamp(c.targetCpa * ib.baseCvr * precision * 0.65 * controlMult, marketCpc * 0.5, marketCpc * 3.5)
  const bidRatio = bidAmount / marketCpc

  // 竞争对手：只计算与当前行业/城市重叠的代理公司
  const relevant = state.competitors.filter((cp) =>
    (cp.cities.length === 0 || cp.cities.includes(city)) &&
    (cp.industries.length === 0 || cp.industries.includes(c.industry)),
  )
  const avgBidFactor = relevant.length
    ? relevant.reduce((s, cp) => s + cp.bidFactor, 0) / relevant.length
    : 0.9
  const competitorBid = marketCpc * (0.7 + avgBidFactor * 0.3) * rand(0.9, 1.15)

  // 质量分：素材、人群、出价、门店评分、竞争力、预期点击率、衰减系数
  const expectedCtr = creativeCtr * precision * (avgCreativeQuality / 0.85) * gf.ctr
  const qualityScore = clamp(
    (0.2 * avgCreativeQuality +
    0.18 * precision +
    0.16 * clamp(bidRatio / 1.2, 0.4, 2) +
    0.14 * (merchant.storeRating / 5) +
    0.12 * merchant.competitiveness +
    0.2 * clamp(expectedCtr / 0.035, 0.5, 1.8)) * ctrDecay,
    0.45, 1.5,
  )

  const edge = (bidAmount - competitorBid) / competitorBid
  const winRate = clamp(sigmoid((0.15 + edge * 0.7 + (qualityScore - 0.85) * 0.6) * 3), 0.02, 0.96)

  // 预算节奏：剩余预算按剩余小时平滑分配，peak / accelerated 模式加速消耗
  const remainingDaily = Math.max(0, c.dailyBudget - todaySpent)
  const remainingTotal = Math.max(0, c.totalBudget - c.metrics.spend)
  const remainingBalance = Math.max(0, state.account.balance)
  const remaining = Math.min(remainingDaily, remainingTotal, remainingBalance)
  if (remaining <= 0.01) return null

  const hoursLeft = Math.max(1, 24 - hour)
  const paceBase = clamp(remainingDaily / hoursLeft / Math.max(1, c.dailyBudget / 24), 0, 2)
  const speedBoost = c.deliverySpeed === 'accelerated' ? 1.32 : 1.0
  const pace = paceBase * (c.budgetMode === 'peak' ? (peak ? 1.45 : 0.62) : 1) * speedBoost
  const budgetScale = clamp(c.dailyBudget / 8000, 0.15, 30)

  let impressions = trafficPool * winRate * 0.32 * budgetScale * pace
  const ctr = clamp(
    creativeCtr * (avgCreativeQuality / 0.85) * precision * gf.ctr * ctrDecay *
    (peak ? 1.12 : 0.94) * (merchant.storeRating / 4.7) *
    GENDER_FACTOR[c.targeting.gender] * CONSUMPTION_FACTOR[c.targeting.consumption] * ctrEvent,
    0.004, 0.12,
  )
  let clicks = impressions * ctr
  const cpc = clamp(
    marketCpc * clamp(0.55 + bidRatio * 0.42, 0.45, 2.4) / qualityScore,
    marketCpc * 0.35, marketCpc * 3.2,
  )

  let spend = clicks * cpc
  let hitDailyCap = false
  let hitTotalCap = false
  if (spend >= remaining) {
    const ratio = remaining / Math.max(0.0001, spend)
    spend = remaining
    clicks *= ratio
    impressions *= ratio
    if (remaining === remainingDaily) hitDailyCap = true
    if (remaining === remainingTotal) hitTotalCap = true
  }
  if (spend <= 0) return null

  // 转化漏斗：点击 → 咨询 → 下单 → 支付 → 核销，各阶段独立系数
  const ratingFactor = 0.8 + (merchant.storeRating - 4.5) * 0.4
  const priceFactor = clamp(merchant.profitMargin / 0.45, 0.8, 1.2)
  const baseCvr = ib.baseCvr * (merchant.historicalCvr / 0.09) * precision *
    appeal * ratingFactor * priceFactor * cvrEvent * gf.cvr
  const consultRate = clamp(0.2 * precision * appeal * gf.consult, 0.07, 0.45)
  const consultations = clicks * consultRate
  const orders = Math.min(clicks * clamp(baseCvr, 0.004, 0.28), consultations)
  const paymentRate = clamp(0.84 + (merchant.storeRating - 4.5) * 0.06, 0.65, 0.97)
  const payments = orders * paymentRate
  const fulfillRate = clamp(0.79 + (merchant.storeRating - 4.5) * 0.05, 0.55, 0.94)
  const fulfillments = payments * fulfillRate

  // 选定具体商品时优先参考该商品价格
  const chosenProd = c.productId ? merchant.products.find((pr) => pr.id === c.productId) : undefined
  const rawTicket = chosenProd
    ? chosenProd.price
    : merchant.products.reduce((s, prod) => s + prod.price, 0) / merchant.products.length
  const avgTicket = Math.min(rawTicket, ib.avgTicket * 1.5) * gf.ticket
  const gmv = payments * avgTicket * rand(0.92, 1.08)

  // 财务结算：代理商从商家成交额中分成，另收广告服务费，扣除运营成本
  const settlementRate = clamp(0.3 + (merchant.storeRating - 4.5) * 0.02, 0.27, 0.34)
  const settlement = gmv * settlementRate
  const agencyFee = spend * 0.15
  const operatingCost = spend * 0.04 + gmv * 0.02

  return {
    campaignId: c.id,
    spend, gmv, settlement, agencyFee, operatingCost,
    city,
    winRate, cpc, ctr,
    hitDailyCap, hitTotalCap,
    metrics: {
      impressions, clicks, consultations, orders, payments, fulfillments,
      spend, transactionAmount: gmv,
    },
  }
}

export function runSimulationHour(ctx: SimContext): TickOutcome {
  const { state, simTime, todaySpentMap } = ctx
  const date = dateKey(simTime)
  const hour = hourOf(simTime)
  const dow = dayOfWeek(simTime)
  const month = monthOf(simTime)

  const newEvent = maybeGenerateEvent(state.events, simTime)
  const allEvents = newEvent ? [...state.events, newEvent] : state.events
  const events = activeEvents(allEvents, simTime)

  const results: CampaignTickResult[] = []
  for (const campaign of state.campaigns) {
    const result = simulateCampaignHour({
      campaign, state, simTime, date, hour, dow, month, events,
      todaySpent: todaySpentMap[campaign.id] ?? 0,
    })
    if (result) results.push(result)
  }

  const totals: TickTotals = {
    spend: 0, gmv: 0, settlement: 0, agencyFee: 0, operatingCost: 0,
    impressions: 0, clicks: 0, consultations: 0, orders: 0, payments: 0, fulfillments: 0,
  }
  for (const r of results) {
    totals.spend += r.spend
    totals.gmv += r.gmv
    totals.settlement += r.settlement
    totals.agencyFee += r.agencyFee
    totals.operatingCost += r.operatingCost
    totals.impressions += r.metrics.impressions
    totals.clicks += r.metrics.clicks
    totals.consultations += r.metrics.consultations
    totals.orders += r.metrics.orders
    totals.payments += r.metrics.payments
    totals.fulfillments += r.metrics.fulfillments
  }

  return { simTime, date, hour, results, totals, newEvent }
}

/** 推荐出价区间，用于创建/编辑计划时提示 */
export function suggestBidRange(industry: Campaign['industry'], city?: string): [number, number] {
  const base = INDUSTRY_BENCHMARK[industry].cpcBase * (city ? getCityBenchmark(city).cpcFactor : 1)
  return [Number((base * 0.65).toFixed(2)), Number((base * 1.6).toFixed(2))]
}

export { ALL_CITIES, GOAL_FACTORS }
