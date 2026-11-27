/** 巨量本地推模拟系统 · 全局数据模型 */

export const INDUSTRIES = [
  '餐饮美食', '酒店民宿', '休闲娱乐', '美容美发', '健身运动',
  '旅游景区', '教育培训', '汽车服务', '生活服务', '零售购物',
] as const
export type Industry = (typeof INDUSTRIES)[number]

export const GOALS = [
  '门店推广', '商品推广', '团购套餐推广', '直播间推广', '短视频推广', '获取线索',
] as const
export type Goal = (typeof GOALS)[number] | '品牌曝光' | '到店引流'

export const PROMOTION_OBJECTS = [
  '门店', '商品', '团购套餐', '直播间', '短视频素材',
] as const
export type PromotionObject = (typeof PROMOTION_OBJECTS)[number]

export type CampaignStatus =
  | 'not_started'
  | 'reviewing'
  | 'rejected'
  | 'active'
  | 'paused'
  | 'budget_exhausted'
  | 'completed'
  | 'deleted'

export type BidType = 'auto' | 'manual'
export type RegionMode = 'nationwide' | 'province' | 'city' | 'district'
export type DeliverySpeed = 'standard' | 'accelerated'
export type CostControl = 'balanced' | 'strict' | 'max_conversion'

export interface AdAccount {
  id: string
  name: string
  advertiserId: string
  role: string
  region: string
  status: 'normal' | 'warning'
}

export interface Product {
  id: string
  name: string
  price: number
  cost: number
}

export interface Merchant {
  id: string
  name: string
  industry: Industry
  province: string
  city: string
  district: string
  products: Product[]
  merchantBudget: number
  profitMargin: number
  storeRating: number
  historicalCvr: number
  competitiveness: number
  tags: string[]
}

export interface Targeting {
  ageMin: number
  ageMax: number
  gender: '不限' | '男' | '女'
  consumption: '不限' | '高' | '中' | '低'
  interests: string[]
  intents: string[]
  activeHours: number[]
  customAudience: boolean
  radiusKm: number
}

export interface Creative {
  id: string
  name: string
  type: 'video' | 'image'
  industry: Industry | '通用'
  quality: number
  ctrBase: number
  appeal: number
  duration: string
  tint: string
}

export interface AdCopy {
  title: string
  copy: string
  cta: string
  landingPage: string
}

/** 全漏斗指标：点击 → 咨询 → 下单 → 支付 → 核销 */
export interface Metrics {
  impressions: number
  clicks: number
  consultations: number
  orders: number
  payments: number
  fulfillments: number
  spend: number
  transactionAmount: number
}

export interface Campaign {
  id: string
  name: string
  accountId?: string
  adGroupName?: string
  merchantId: string
  goal: Goal
  promotionObject?: PromotionObject
  productId?: string
  industry: Industry
  regionMode: RegionMode
  regions: string[]
  targeting: Targeting
  dailyBudget: number
  totalBudget: number
  bidType: BidType
  bidAmount: number
  targetCpa: number
  budgetMode: 'uniform' | 'peak'
  deliverySpeed?: DeliverySpeed
  costControl?: CostControl
  startDate: string
  endDate: string
  creativeIds: string[]
  adCopy?: AdCopy
  status: CampaignStatus
  reviewNote?: string
  reviewTicksLeft?: number
  lowCtrStreak?: number
  zeroSpendHours?: number
  metrics: Metrics
  createdAt: number
  updatedAt: number
  lastRunAt: number
  totalDaysRun: number
}

export interface Competitor {
  id: string
  name: string
  type: string
  budget: number
  bidFactor: number
  industries: Industry[]
  cities: string[]
}

export type EventType =
  | 'holiday' | 'industry_boom' | 'bid_war' | 'creative_fatigue'
  | 'budget_change' | 'traffic_anomaly' | 'platform_cost'

export interface MarketEvent {
  id: string
  name: string
  description: string
  type: EventType
  industries: Industry[]
  cities: string[]
  cpcFactor: number
  ctrFactor: number
  conversionFactor: number
  demandFactor: number
  startedAt: number
  durationMs: number
}

export type TransactionType =
  | 'initial'
  | 'ad_spend'
  | 'settlement'
  | 'agency_fee'
  | 'operating_cost'
  | 'recharge'
  | 'refund'
  | 'budget_freeze'
  | 'budget_release'
  | 'adjustment'

export interface Transaction {
  id: string
  timestamp: number
  type: TransactionType
  amount: number
  balanceAfter: number
  campaignId?: string
  merchantId?: string
  description: string
}

export interface DailyReport {
  date: string
  spend: number
  transactionAmount: number
  orders: number
  payments?: number
  settlement: number
  agencyFee: number
  operatingCost: number
  profit: number
  impressions: number
  clicks: number
  consultations: number
  fulfillments: number
}

export interface HourlyPoint {
  timestamp: number
  date: string
  hour: number
  spend: number
  transactionAmount: number
  impressions: number
  clicks: number
  payments: number
}

export interface DailyCampaignMetric extends Metrics {
  date: string
  campaignId: string
}

export interface Account {
  initialCapital: number
  balance: number
  frozenBalance: number
  totalRecharge: number
  totalRefund: number
  totalAdjustment: number
  totalAdSpend: number
  totalTransactionAmount: number
  totalOrders: number
  totalSettlement: number
  totalAgencyFee: number
  totalOperatingCost: number
  totalProfit: number
}

export type SuggestionType =
  | 'low_ctr' | 'high_cpc' | 'low_cvr' | 'low_roi'
  | 'fast_spend' | 'region_roi' | 'hour_roi'

export interface Suggestion {
  id: string
  campaignId: string
  type: SuggestionType
  severity: 'high' | 'medium' | 'low'
  title: string
  detail: string
  patch: Partial<Pick<Campaign, 'bidAmount' | 'dailyBudget' | 'targetCpa' | 'status' | 'bidType'>>
  createdAt: number
  status: 'pending' | 'accepted' | 'rejected'
}

export interface OperationLog {
  id: string
  timestamp: number
  action: string
  detail: string
  campaignId?: string
}

export interface AnomalyAlert {
  id: string
  severity: 'high' | 'medium' | 'low'
  category: 'fast_spend' | 'budget_low' | 'ctr_drop' | 'cpa_high' | 'zero_spend' | 'balance_low' | 'review_rejected'
  title: string
  detail: string
  campaignId?: string
  campaignName?: string
  metricLabel?: string
}

export interface SimState {
  adAccounts: AdAccount[]
  activeAccountId: string
  account: Account
  campaigns: Campaign[]
  transactions: Transaction[]
  dailyReports: DailyReport[]
  hourlySnapshots: HourlyPoint[]
  dailyCampaignMetrics: DailyCampaignMetric[]
  cityStats: Record<string, Metrics>
  hourStats: Record<string, Metrics>
  suggestions: Suggestion[]
  logs: OperationLog[]
  events: MarketEvent[]
  competitors: Competitor[]
  savedDraft: unknown | null
  lastTick: number
  simDays: number
  paused: boolean
  speed: number
}
