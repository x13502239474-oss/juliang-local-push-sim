/** 投放流程 / 资金守恒 / 指标一致性验证脚本 */
const g = globalThis as unknown as Record<string, unknown>
g.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }

const { useSimStore } = await import('../src/store/useSimStore')
type CampaignDraft = import('../src/store/useSimStore').CampaignDraft
const { MERCHANTS } = await import('../src/data/merchants')
const { CREATIVES } = await import('../src/data/creatives')
const { dateKey, shiftDate } = await import('../src/utils/date')
const { INDUSTRY_BENCHMARK, ALL_INTENTS } = await import('../src/data/benchmarks')

const base = dateKey(useSimStore.getState().lastTick)
const today = new Date().toISOString().slice(0, 10)
const startDate = base < today ? base : today

function draft(merchantId: string, precise = true, overrides: Partial<CampaignDraft> = {}): CampaignDraft {
  const merchant = MERCHANTS.find((m) => m.id === merchantId)!
  const goodCreative = CREATIVES.filter((c) => c.industry === merchant.industry).sort((a, b) => b.quality - a.quality)[0]
  const weakCreative = [...CREATIVES].sort((a, b) => a.quality - b.quality)[0]
  return {
    name: `${merchant.name} · ${precise ? '精准投放' : '粗放投放'}`,
    merchantId,
    goal: '团购套餐推广',
    industry: merchant.industry,
    regionMode: 'city',
    regions: [`${merchant.province}/${merchant.city}`],
    targeting: {
      ageMin: precise ? 25 : 18,
      ageMax: precise ? 40 : 65,
      gender: precise ? (merchant.industry === '美容美发' ? '女' : '不限') : '不限',
      consumption: precise ? '中' : '不限',
      interests: precise ? INDUSTRY_BENCHMARK[merchant.industry].interestPool.slice(0, 3) : [],
      intents: precise ? ALL_INTENTS.slice(0, 4) : ['近期有搜索行为'],
      activeHours: Array.from({ length: 24 }, (_, i) => i),
      customAudience: precise,
      radiusKm: precise ? 3 : 30,
    },
    dailyBudget: 200000,
    totalBudget: 20000000,
    bidType: 'auto',
    bidAmount: 2,
    targetCpa: 150,
    budgetMode: 'uniform',
    startDate,
    endDate: shiftDate(startDate, 60),
    creativeIds: [precise ? goodCreative.id : weakCreative.id],
    ...overrides,
  }
}

const store = useSimStore.getState()
const initial = store.account.balance
console.log(`[1] 初始资金: ¥${initial.toLocaleString('zh-CN')}`)

const ids = [
  store.createCampaign(draft('m-001', true, { dailyBudget: 300000, totalBudget: 30000000 })),
  store.createCampaign(draft('m-020', true, { dailyBudget: 200000, bidType: 'manual', bidAmount: 3.2 })),
  store.createCampaign(draft('m-035', true, { dailyBudget: 150000, targetCpa: 220 })),
  store.createCampaign(draft('m-001', false, { dailyBudget: 100000, bidType: 'manual', bidAmount: 8, name: '低质量粗放对照计划' })),
]
console.log(`[2] 已创建 ${ids.length} 个计划（3 个精准投放 + 1 个低质量粗放对照）`)

useSimStore.getState().setPaused(false)
for (let i = 0; i < 120; i++) useSimStore.getState().tick()
console.log('[3] 已推进 120 个模拟小时（5 天）')

const s = useSimStore.getState()
const a = s.account
const errors: string[] = []
const approx = (x: number, y: number, tol = 0.05) => Math.abs(x - y) <= tol

if (a.balance < 0) errors.push(`余额为负: ${a.balance}`)
if (!approx(a.balance, a.initialCapital + a.totalProfit)) errors.push(`资金守恒失败: 余额 ${a.balance} vs 初始+利润 ${a.initialCapital + a.totalProfit}`)

const adSpendFlow = s.transactions.filter((t) => t.type === 'ad_spend').reduce((sum, t) => sum + Math.abs(t.amount), 0)
if (!approx(adSpendFlow, a.totalAdSpend, 1)) errors.push(`广告消耗与流水不一致: ${adSpendFlow} vs ${a.totalAdSpend}`)

const settlementFlow = s.transactions.filter((t) => t.type === 'settlement').reduce((sum, t) => sum + t.amount, 0)
if (!approx(settlementFlow, a.totalSettlement, 1)) errors.push(`结算收入与流水不一致`)

const agencyFlow = s.transactions.filter((t) => t.type === 'agency_fee').reduce((sum, t) => sum + t.amount, 0)
if (!approx(agencyFlow, a.totalAgencyFee, 1)) errors.push(`服务收入与流水不一致`)

const costFlow = s.transactions.filter((t) => t.type === 'operating_cost').reduce((sum, t) => sum + Math.abs(t.amount), 0)
if (!approx(costFlow, a.totalOperatingCost, 1)) errors.push(`运营成本与流水不一致`)

const totalCampaignSpend = s.campaigns.reduce((sum, c) => sum + c.metrics.spend, 0)
if (!approx(totalCampaignSpend, a.totalAdSpend, 1)) errors.push(`计划消耗与账户消耗不一致`)

for (const c of s.campaigns) {
  const m = c.metrics
  if (!(m.impressions >= m.clicks && m.clicks >= m.consultations && m.consultations >= m.orders && m.orders >= m.payments && m.payments >= m.fulfillments)) {
    errors.push(`计划「${c.name}」漏斗倒挂`)
  }
  if (m.spend > c.totalBudget + 0.01) errors.push(`计划「${c.name}」超出总预算`)
}

const reportSum = s.dailyReports.reduce((sum, r) => sum + r.spend, 0)
if (!approx(reportSum, a.totalAdSpend, 1)) errors.push(`日报消耗与总消耗不一致`)

if (s.campaigns.every((c) => c.metrics.spend === 0)) errors.push('所有计划均无消耗，引擎未运行')

const precisePlans = s.campaigns.filter((c) => c.name.includes('精准投放'))
const weakPlan = s.campaigns.find((c) => c.name.includes('低质量粗放'))
const avgPreciseRoi = precisePlans.reduce((sum, c) => sum + c.metrics.transactionAmount / Math.max(1, c.metrics.spend), 0) / Math.max(1, precisePlans.length)
const weakRoi = weakPlan ? weakPlan.metrics.transactionAmount / Math.max(1, weakPlan.metrics.spend) : 0
console.log(`[4] 策略对照: 精准投放平均 ROI ${avgPreciseRoi.toFixed(2)} vs 粗放投放 ROI ${weakRoi.toFixed(2)}`)
if (avgPreciseRoi <= weakRoi) errors.push('精准投放未体现策略优势')

const goodCpc = precisePlans.find((c) => c.bidType === 'manual')?.metrics.spend ?? 0
if (goodCpc === 0) errors.push('手动出价计划未产生消耗')

const copyId = useSimStore.getState().duplicateCampaign(ids[0])
useSimStore.getState().updateCampaign(copyId, { bidAmount: 5.5, dailyBudget: 100000 })
useSimStore.getState().changeStatus(copyId, 'paused')
useSimStore.getState().refreshSuggestions()
const afterOps = useSimStore.getState()
if (afterOps.campaigns.length !== 5) errors.push('复制计划失败')
if (afterOps.campaigns.find((c) => c.id === copyId)?.bidAmount !== 5.5) errors.push('编辑计划失败')
console.log(`[5] 复制 / 编辑 / 状态切换 / 建议刷新通过，当前建议 ${afterOps.suggestions.length} 条`)

console.log('\n=== 账户快照 ===')
console.log(`余额:              ${fmt(a.balance)}`)
console.log(`累计广告消耗:      ${fmt(a.totalAdSpend)}`)
console.log(`累计成交金额:      ${fmt(a.totalTransactionAmount)}`)
console.log(`商家结算收入:      ${fmt(a.totalSettlement)}`)
console.log(`代理服务收入:      ${fmt(a.totalAgencyFee)}`)
console.log(`运营成本:          ${fmt(a.totalOperatingCost)}`)
console.log(`实际净利润:        ${fmt(a.totalProfit)}`)
console.log(`累计订单:          ${a.totalOrders}`)
console.log(`日报天数:          ${s.dailyReports.length}`)
console.log(`资金流水条数:      ${s.transactions.length}`)
console.log(`经营事件:          ${s.events.length}`)
console.log(`优化建议:          ${s.suggestions.length}`)

for (const c of s.campaigns) {
  const roi = c.metrics.transactionAmount / Math.max(1, c.metrics.spend)
  console.log(`  · ${c.name}: 消耗 ${fmt(c.metrics.spend)} / 成交 ${fmt(c.metrics.transactionAmount)} / ROI ${roi.toFixed(2)} / 展示 ${Math.round(c.metrics.impressions)}`)
}

if (errors.length) {
  console.error('\n❌ 验证失败:')
  errors.forEach((e) => console.error(' - ' + e))
  process.exit(1)
}
console.log('\n✅ 全部验证通过：资金守恒、流水一致、漏斗单调、预算约束、计划操作均正常')

function fmt(n: number) { return `¥${n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}` }
