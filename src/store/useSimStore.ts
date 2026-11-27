import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AdAccount, AdCopy, Campaign, CampaignStatus, CostControl, DailyCampaignMetric,
  DailyReport, DeliverySpeed, HourlyPoint, Metrics, OperationLog, PromotionObject,
  SimState, Suggestion, Transaction,
} from '@/types'
import { COMPETITORS } from '@/data/competitors'
import { MERCHANTS, getMerchant } from '@/data/merchants'
import { CREATIVES } from '@/data/creatives'
import { ALL_INTENTS, INDUSTRY_BENCHMARK } from '@/data/benchmarks'
import { HOUR_MS, DAY_MS, SIM_START, dateKey, hourOf, shiftDate } from '@/utils/date'
import { emptyMetrics, runSimulationHour } from '@/engine/simulation'
import { generateSuggestions } from '@/engine/suggestions'

export type CampaignDraft = Pick<
  Campaign,
  'name' | 'merchantId' | 'goal' | 'industry' | 'regionMode' | 'regions' |
  'targeting' | 'dailyBudget' | 'totalBudget' | 'bidType' | 'bidAmount' |
  'targetCpa' | 'budgetMode' | 'startDate' | 'endDate' | 'creativeIds'
> & {
  accountId?: string
  adGroupName?: string
  promotionObject?: PromotionObject
  productId?: string
  deliverySpeed?: DeliverySpeed
  costControl?: CostControl
  adCopy?: AdCopy
}

export interface SimStore extends SimState {
  tick: () => void
  setPaused: (paused: boolean) => void
  setSpeed: (speed: number) => void
  setActiveAccount: (accountId: string) => void
  createCampaign: (draft: CampaignDraft, opts?: { requireReview?: boolean }) => string
  updateCampaign: (id: string, patch: Partial<Campaign>) => void
  changeStatus: (id: string, status: CampaignStatus) => void
  resubmitCampaign: (id: string) => void
  deleteCampaign: (id: string) => void
  duplicateCampaign: (id: string) => string
  batchStatus: (ids: string[], status: CampaignStatus) => void
  batchDelete: (ids: string[]) => void
  handleSuggestion: (id: string, accept: boolean) => void
  refreshSuggestions: () => void
  recharge: (amount: number, note?: string) => boolean
  refund: (amount: number, note?: string) => boolean
  freezeBudget: (amount: number, note?: string, campaignId?: string) => boolean
  releaseBudget: (amount: number, note?: string, campaignId?: string) => boolean
  adjustAccount: (amount: number, note?: string) => boolean
  saveDraft: (draft: CampaignDraft | null) => void
  loadSamplePortfolio: () => void
  resetAll: () => void
  log: (action: string, detail: string, campaignId?: string) => void
}

const MAX_TRANSACTIONS = 12000
const MAX_LOGS = 500
const MAX_EVENTS = 200
const MAX_SUGGESTIONS = 200
const MAX_HOURLY = 72

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export const DEFAULT_AD_ACCOUNTS: AdAccount[] = [
  { id: 'acc-main', name: '星辰本地生活 · 主投放户', advertiserId: '1842901278', role: '代理商主账户', region: '全国通投', status: 'normal' },
  { id: 'acc-food', name: '华南餐饮直客专户', advertiserId: '1842908841', role: '垂直行业子户', region: '华南大区', status: 'normal' },
  { id: 'acc-travel', name: '酒旅美业大促专户', advertiserId: '1842915609', role: '大促专项子户', region: '一线及新一线', status: 'normal' },
]

export function makeInitialState(): SimState {
  return {
    adAccounts: DEFAULT_AD_ACCOUNTS.map((a) => ({ ...a })),
    activeAccountId: 'all',
    account: {
      initialCapital: 100_000_000,
      balance: 100_000_000,
      frozenBalance: 0,
      totalRecharge: 0,
      totalRefund: 0,
      totalAdjustment: 0,
      totalAdSpend: 0,
      totalTransactionAmount: 0,
      totalOrders: 0,
      totalSettlement: 0,
      totalAgencyFee: 0,
      totalOperatingCost: 0,
      totalProfit: 0,
    },
    campaigns: [],
    transactions: [{
      id: 'tx-initial',
      timestamp: SIM_START,
      type: 'initial',
      amount: 100_000_000,
      balanceAfter: 100_000_000,
      description: '账户初始资金到账',
    }],
    dailyReports: [],
    hourlySnapshots: [],
    dailyCampaignMetrics: [],
    cityStats: {},
    hourStats: {},
    suggestions: [],
    logs: [{
      id: 'log-initial',
      timestamp: SIM_START,
      action: '账户初始化',
      detail: '模拟账户创建完成，初始资金 ¥100,000,000 已到账。',
    }],
    events: [],
    competitors: COMPETITORS.map((c) => ({ ...c })),
    savedDraft: null,
    lastTick: SIM_START,
    simDays: 0,
    paused: true,
    speed: 1,
  }
}

function addMetrics(a: Metrics, b: Metrics): Metrics {
  return {
    impressions: a.impressions + b.impressions,
    clicks: a.clicks + b.clicks,
    consultations: a.consultations + b.consultations,
    orders: a.orders + b.orders,
    payments: a.payments + b.payments,
    fulfillments: a.fulfillments + b.fulfillments,
    spend: a.spend + b.spend,
    transactionAmount: a.transactionAmount + b.transactionAmount,
  }
}

function mergeMetric(a: DailyCampaignMetric, b: ReturnType<typeof emptyMetrics>): DailyCampaignMetric {
  return {
    date: a.date,
    campaignId: a.campaignId,
    impressions: a.impressions + b.impressions,
    clicks: a.clicks + b.clicks,
    consultations: a.consultations + b.consultations,
    orders: a.orders + b.orders,
    payments: a.payments + b.payments,
    fulfillments: a.fulfillments + b.fulfillments,
    spend: a.spend + b.spend,
    transactionAmount: a.transactionAmount + b.transactionAmount,
  }
}

function newDailyReport(date: string): DailyReport {
  return {
    date, spend: 0, transactionAmount: 0, orders: 0, payments: 0, settlement: 0,
    agencyFee: 0, operatingCost: 0, profit: 0, impressions: 0,
    clicks: 0, consultations: 0, fulfillments: 0,
  }
}

const cap = <T,>(list: T[], max: number) => (list.length > max ? list.slice(list.length - max) : list)

export const useSimStore = create<SimStore>()(
  persist(
    (set, get) => ({
      ...makeInitialState(),

      log: (action, detail, campaignId) => set((s) => ({
        logs: cap([...s.logs, { id: uid('log'), timestamp: Date.now(), action, detail, campaignId }], MAX_LOGS),
      })),

      setPaused: (paused) => {
        set({ paused })
        get().log(paused ? '暂停投放引擎' : '启动投放引擎', paused ? '模拟时间已暂停，所有计划停止消耗。' : '模拟时间开始推进，计划按竞价结果持续消耗。')
      },

      setSpeed: (speed) => set({ speed }),

      setActiveAccount: (accountId) => set({ activeAccountId: accountId }),

      tick: () => {
        const s = get()
        if (s.paused) return

        const simTime = s.lastTick + HOUR_MS
        const date = dateKey(simTime)
        const prevDate = dateKey(s.lastTick)
        const isNewDay = date !== prevDate
        const hour = hourOf(simTime)

        const todaySpentMap: Record<string, number> = {}
        for (const m of s.dailyCampaignMetrics) {
          if (m.date === date) todaySpentMap[m.campaignId] = (todaySpentMap[m.campaignId] ?? 0) + m.spend
        }

        // 先处理状态流转：审核中 → 投放中/未开始，未开始到达开始日期 → 投放中，跨天恢复日预算耗尽的计划
        const preLogs: OperationLog[] = []
        const preparedCampaigns = s.campaigns.map((c) => {
          if (c.status === 'deleted' || c.status === 'completed' || c.status === 'paused' || c.status === 'rejected') {
            return c
          }
          if (c.status === 'reviewing') {
            const left = (c.reviewTicksLeft ?? 1) - 1
            if (left <= 0) {
              const badCopy = c.adCopy?.title && /绝对|第一|包过|100%/.test(c.adCopy.title)
              if (badCopy) {
                preLogs.push({ id: uid('log'), timestamp: simTime, action: '审核未通过', detail: `计划「${c.name}」标题含极限违禁词，请修改后重新提交。`, campaignId: c.id })
                return { ...c, status: 'rejected' as CampaignStatus, reviewTicksLeft: 0, reviewNote: '广告标题包含极限用语（如“绝对/第一/100%”），不符合平台规范。', updatedAt: simTime }
              }
              const nextStatus: CampaignStatus = date < c.startDate ? 'not_started' : 'active'
              preLogs.push({ id: uid('log'), timestamp: simTime, action: '审核通过', detail: `计划「${c.name}」已通过平台审核，${nextStatus === 'active' ? '开始参与竞价投放' : '等待到达开始日期'}。`, campaignId: c.id })
              return { ...c, status: nextStatus, reviewTicksLeft: 0, reviewNote: undefined, updatedAt: simTime }
            }
            return { ...c, reviewTicksLeft: left }
          }
          if (c.status === 'not_started' && date >= c.startDate && date <= c.endDate) {
            return { ...c, status: 'active' as CampaignStatus, updatedAt: simTime }
          }
          if (c.status === 'budget_exhausted' && isNewDay && s.account.balance > 1 && c.metrics.spend < c.totalBudget) {
            return { ...c, status: 'active' as CampaignStatus, updatedAt: simTime }
          }
          if (date > c.endDate) {
            preLogs.push({ id: uid('log'), timestamp: simTime, action: '计划结束', detail: `计划「${c.name}」已到达排期结束日期，自动结束投放。`, campaignId: c.id })
            return { ...c, status: 'completed' as CampaignStatus, updatedAt: simTime }
          }
          return c
        })

        const outcome = runSimulationHour({
          state: { ...s, campaigns: preparedCampaigns },
          simTime,
          todaySpentMap,
        })

        // 资金流水：每笔收支都记录余额变化（不提前 clamp，与总账净额保持严格一致）
        const transactions: Transaction[] = []
        let runningBalance = s.account.balance
        const push = (
          type: Transaction['type'], amount: number, description: string,
          campaignId?: string, merchantId?: string,
        ) => {
          runningBalance = runningBalance + amount
          transactions.push({
            id: uid('tx'), timestamp: simTime, type, amount,
            balanceAfter: runningBalance, description, campaignId, merchantId,
          })
        }

        for (const r of outcome.results) {
          const campaign = preparedCampaigns.find((c) => c.id === r.campaignId)
          if (!campaign) continue
          const merchant = getMerchant(campaign.merchantId)
          push('ad_spend', -r.spend, `${campaign.name} · 广告消耗`, campaign.id, merchant?.id)
          if (r.settlement > 0) push('settlement', r.settlement, `${campaign.name} · 商家成交分成`, campaign.id, merchant?.id)
          if (r.agencyFee > 0) push('agency_fee', r.agencyFee, `${campaign.name} · 广告代理服务费`, campaign.id, merchant?.id)
          if (r.operatingCost > 0) push('operating_cost', -r.operatingCost, `${campaign.name} · 运营成本`, campaign.id, merchant?.id)
        }

        // 更新计划累计指标、衰减计数与状态
        const campaigns = preparedCampaigns.map((c) => {
          const r = outcome.results.find((x) => x.campaignId === c.id)
          if (!r) {
            if (c.status === 'active' && date >= c.startDate && date <= c.endDate && c.targeting.activeHours.includes(hour)) {
              const spentToday = todaySpentMap[c.id] ?? 0
              if (spentToday >= c.dailyBudget - 0.01 || s.account.balance <= 0.01) {
                return { ...c, status: 'budget_exhausted' as CampaignStatus, updatedAt: simTime }
              }
              return { ...c, zeroSpendHours: (c.zeroSpendHours ?? 0) + 1 }
            }
            return c
          }
          const newSpend = c.metrics.spend + r.spend
          const nextStatus: CampaignStatus =
            newSpend >= c.totalBudget - 0.01
              ? 'completed'
              : r.hitDailyCap
                ? 'budget_exhausted'
                : c.status
          const lowCtrStreak = r.ctr < 0.015 ? Math.min(8, (c.lowCtrStreak ?? 0) + 1) : Math.max(0, (c.lowCtrStreak ?? 0) - 1)
          return {
            ...c,
            metrics: addMetrics(c.metrics, r.metrics),
            status: nextStatus,
            lowCtrStreak,
            zeroSpendHours: 0,
            lastRunAt: simTime,
            updatedAt: simTime,
          }
        }) as Campaign[]

        // 更新日维度计划指标
        const dailyCampaignMetrics = [...s.dailyCampaignMetrics]
        for (const r of outcome.results) {
          const idx = dailyCampaignMetrics.findIndex((m) => m.date === date && m.campaignId === r.campaignId)
          if (idx >= 0) dailyCampaignMetrics[idx] = mergeMetric(dailyCampaignMetrics[idx], r.metrics)
          else dailyCampaignMetrics.push({ date, campaignId: r.campaignId, ...r.metrics })
        }

        // 城市与时段维度统计
        const cityStats = { ...s.cityStats }
        const hourStats = { ...s.hourStats }
        const hourKey = String(hour)
        for (const r of outcome.results) {
          cityStats[r.city] = addMetrics(cityStats[r.city] ?? emptyMetrics(), r.metrics)
          hourStats[hourKey] = addMetrics(hourStats[hourKey] ?? emptyMetrics(), r.metrics)
        }

        // 更新每日财务报表
        const dailyReports = [...s.dailyReports]
        let reportIdx = dailyReports.findIndex((r) => r.date === date)
        if (reportIdx < 0) {
          dailyReports.push(newDailyReport(date))
          dailyReports.sort((a, b) => a.date.localeCompare(b.date))
          reportIdx = dailyReports.findIndex((r) => r.date === date)
        }
        const prev = dailyReports[reportIdx]
        const t = outcome.totals
        const nextReport: DailyReport = {
          ...prev,
          spend: prev.spend + t.spend,
          transactionAmount: prev.transactionAmount + t.gmv,
          orders: prev.orders + Math.round(t.orders),
          payments: (prev.payments ?? prev.orders) + t.payments,
          settlement: prev.settlement + t.settlement,
          agencyFee: prev.agencyFee + t.agencyFee,
          operatingCost: prev.operatingCost + t.operatingCost,
          impressions: prev.impressions + t.impressions,
          clicks: prev.clicks + t.clicks,
          consultations: prev.consultations + t.consultations,
          fulfillments: prev.fulfillments + t.fulfillments,
        }
        nextReport.profit = nextReport.settlement + nextReport.agencyFee - nextReport.spend - nextReport.operatingCost
        dailyReports[reportIdx] = nextReport

        // 小时级快照（供「今日」趋势图使用）
        const hourlyPoint: HourlyPoint = {
          timestamp: simTime,
          date,
          hour,
          spend: t.spend,
          transactionAmount: t.gmv,
          impressions: t.impressions,
          clicks: t.clicks,
          payments: t.payments,
        }
        const hourlySnapshots = cap([...(s.hourlySnapshots ?? []), hourlyPoint], MAX_HOURLY)

        // 更新账户总账（与逐笔流水完全一致）
        const a = s.account
        const account = {
          ...a,
          balance: runningBalance,
          totalAdSpend: a.totalAdSpend + t.spend,
          totalTransactionAmount: a.totalTransactionAmount + t.gmv,
          totalOrders: a.totalOrders + Math.round(t.orders),
          totalSettlement: a.totalSettlement + t.settlement,
          totalAgencyFee: a.totalAgencyFee + t.agencyFee,
          totalOperatingCost: a.totalOperatingCost + t.operatingCost,
        }
        account.totalProfit = account.totalSettlement + account.totalAgencyFee - account.totalAdSpend - account.totalOperatingCost

        const newLogs: OperationLog[] = [...preLogs]
        if (outcome.newEvent) {
          newLogs.push({ id: uid('log'), timestamp: simTime, action: '市场事件', detail: `${outcome.newEvent.name}：${outcome.newEvent.description}` })
        }
        const completed = campaigns.filter((c, i) => c.status === 'completed' && preparedCampaigns[i].status !== 'completed')
        for (const c of completed) {
          newLogs.push({ id: uid('log'), timestamp: simTime, action: '计划完成', detail: `${c.name} 总预算已耗尽，自动停止投放。`, campaignId: c.id })
        }

        const nextState: SimState = {
          ...s,
          account,
          campaigns,
          transactions: cap([...s.transactions, ...transactions], MAX_TRANSACTIONS),
          dailyReports,
          hourlySnapshots,
          dailyCampaignMetrics,
          cityStats,
          hourStats,
          events: cap(outcome.newEvent ? [...s.events, outcome.newEvent] : s.events, MAX_EVENTS),
          logs: cap([...s.logs, ...newLogs], MAX_LOGS),
          lastTick: simTime,
          simDays: Math.floor((simTime - SIM_START) / DAY_MS),
        }

        if (hour % 6 === 0) {
          const fresh = generateSuggestions(nextState)
          const keys = new Set(nextState.suggestions.filter((x) => x.status === 'pending').map((x) => `${x.campaignId}:${x.type}`))
          const additions = fresh.filter((x) => !keys.has(`${x.campaignId}:${x.type}`))
          nextState.suggestions = cap([...nextState.suggestions, ...additions], MAX_SUGGESTIONS)
        }

        set(nextState)
      },

      createCampaign: (draft, opts) => {
        const s = get()
        const now = Date.now()
        const simDate = dateKey(s.lastTick)
        const id = uid('cmp')
        const merchant = getMerchant(draft.merchantId)
        const initialStatus: CampaignStatus = opts?.requireReview
          ? 'reviewing'
          : draft.startDate > simDate
            ? 'not_started'
            : 'active'
        const campaign: Campaign = {
          ...draft,
          id,
          accountId: draft.accountId ?? (s.activeAccountId === 'all' ? 'acc-main' : s.activeAccountId),
          adGroupName: draft.adGroupName || `${merchant?.name ?? draft.industry} · 默认广告组`,
          promotionObject: draft.promotionObject ?? (draft.goal === '直播间推广' ? '直播间' : draft.goal === '商品推广' ? '商品' : draft.goal === '短视频推广' ? '短视频素材' : draft.goal === '门店推广' ? '门店' : '团购套餐'),
          deliverySpeed: draft.deliverySpeed ?? 'standard',
          costControl: draft.costControl ?? 'balanced',
          adCopy: draft.adCopy ?? {
            title: `${merchant?.name ?? draft.name}限时特惠`,
            copy: '同城精选好店，点击立即领取专属优惠券，到店核销免排队。',
            cta: '立即抢购',
            landingPage: `https://local.douyin.com/poi/${merchant?.id ?? 'store'}`,
          },
          status: initialStatus,
          reviewTicksLeft: opts?.requireReview ? 1 : 0,
          lowCtrStreak: 0,
          zeroSpendHours: 0,
          metrics: emptyMetrics(),
          createdAt: now,
          updatedAt: now,
          lastRunAt: 0,
          totalDaysRun: 0,
        }
        set((st) => ({ campaigns: [campaign, ...st.campaigns], savedDraft: null }))
        get().log('创建计划', `新建推广计划「${draft.name}」，日预算 ¥${draft.dailyBudget.toLocaleString('zh-CN')}（${initialStatus === 'reviewing' ? '审核中' : initialStatus === 'not_started' ? '未开始' : '投放中'}）。`, id)
        return id
      },

      updateCampaign: (id, patch) => {
        set((s) => ({
          campaigns: s.campaigns.map((c) => {
            if (c.id !== id) return c
            const next = { ...c, ...patch, updatedAt: Date.now() }
            // 如果上调了预算且原状态是预算不足，自动恢复投放
            if (c.status === 'budget_exhausted' && patch.dailyBudget && patch.dailyBudget > c.dailyBudget) {
              next.status = 'active'
            }
            return next
          }),
        }))
        const keys = Object.keys(patch).join('、')
        get().log('编辑计划', `修改计划设置：${keys}。`, id)
      },

      changeStatus: (id, status) => {
        set((s) => ({
          campaigns: s.campaigns.map((c) => (c.id === id ? { ...c, status, updatedAt: Date.now() } : c)),
        }))
        const labelMap: Record<CampaignStatus, string> = {
          active: '恢复投放', paused: '暂停投放', completed: '标记完成', deleted: '删除',
          not_started: '未开始', reviewing: '审核中', rejected: '审核未通过', budget_exhausted: '预算不足',
        }
        get().log(labelMap[status], `计划状态已变更为「${labelMap[status]}」。`, id)
      },

      resubmitCampaign: (id) => {
        set((s) => ({
          campaigns: s.campaigns.map((c) => (c.id === id ? {
            ...c,
            status: 'reviewing' as CampaignStatus,
            reviewTicksLeft: 1,
            reviewNote: undefined,
            updatedAt: Date.now(),
          } : c)),
        }))
        get().log('重新提审', '已修改计划并重新提交平台审核。', id)
      },

      deleteCampaign: (id) => {
        const name = get().campaigns.find((c) => c.id === id)?.name ?? ''
        // 软删除：保留历史指标供报表汇总与财务核对，列表过滤 status === 'deleted'
        set((s) => ({
          campaigns: s.campaigns.map((c) => (c.id === id ? { ...c, status: 'deleted' as CampaignStatus, updatedAt: Date.now() } : c)),
        }))
        get().log('删除计划', `已删除计划「${name}」，历史消耗与财务流水完整保留。`, id)
      },

      duplicateCampaign: (id) => {
        const s = get()
        const source = s.campaigns.find((c) => c.id === id)
        if (!source) return ''
        const newId = uid('cmp')
        const copy: Campaign = {
          ...source,
          id: newId,
          name: `${source.name} - 副本`,
          status: 'paused',
          metrics: emptyMetrics(),
          lowCtrStreak: 0,
          zeroSpendHours: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          lastRunAt: 0,
          totalDaysRun: 0,
          targeting: { ...source.targeting, interests: [...source.targeting.interests], intents: [...source.targeting.intents], activeHours: [...source.targeting.activeHours] },
          regions: [...source.regions],
          creativeIds: [...source.creativeIds],
          adCopy: source.adCopy ? { ...source.adCopy } : undefined,
        }
        set({ campaigns: [copy, ...s.campaigns] })
        get().log('复制计划', `由「${source.name}」复制生成新计划，状态为已暂停。`, newId)
        return newId
      },

      batchStatus: (ids, status) => {
        set((s) => ({
          campaigns: s.campaigns.map((c) => (ids.includes(c.id) && c.status !== 'completed' && c.status !== 'deleted' ? { ...c, status, updatedAt: Date.now() } : c)),
        }))
        get().log('批量操作', `${ids.length} 个计划状态已批量变更为「${status === 'active' ? '投放中' : '已暂停'}」。`)
      },

      batchDelete: (ids) => {
        set((s) => ({
          campaigns: s.campaigns.map((c) => (ids.includes(c.id) ? { ...c, status: 'deleted' as CampaignStatus, updatedAt: Date.now() } : c)),
        }))
        get().log('批量删除', `已批量删除 ${ids.length} 个计划，历史数据完整保留。`)
      },

      handleSuggestion: (id, accept) => {
        const s = get()
        const sg = s.suggestions.find((x) => x.id === id)
        if (!sg) return
        if (accept && Object.keys(sg.patch).length) {
          get().updateCampaign(sg.campaignId, sg.patch)
        }
        set({
          suggestions: s.suggestions.map((x) => (x.id === id ? { ...x, status: accept ? 'accepted' : 'rejected' } as Suggestion : x)),
        })
        get().log(accept ? '采纳建议' : '忽略建议', `${sg.title}（计划 ${sg.campaignId}）`, sg.campaignId)
      },

      refreshSuggestions: () => {
        const fresh = generateSuggestions(get())
        set((s) => {
          const keys = new Set(s.suggestions.filter((x) => x.status === 'pending').map((x) => `${x.campaignId}:${x.type}`))
          return { suggestions: cap([...s.suggestions, ...fresh.filter((x) => !keys.has(`${x.campaignId}:${x.type}`))], MAX_SUGGESTIONS) }
        })
      },

      recharge: (amount, note) => {
        if (!Number.isFinite(amount) || amount <= 0) return false
        const s = get()
        const nextBalance = s.account.balance + amount
        const tx: Transaction = {
          id: uid('tx'),
          timestamp: s.lastTick,
          type: 'recharge',
          amount,
          balanceAfter: nextBalance,
          description: note?.trim() || '对公银行转账充值到账',
        }
        set({
          account: {
            ...s.account,
            balance: nextBalance,
            totalRecharge: (s.account.totalRecharge ?? 0) + amount,
          },
          transactions: cap([...s.transactions, tx], MAX_TRANSACTIONS),
        })
        get().log('账户充值', `成功充值 ¥${amount.toLocaleString('zh-CN')}，当前可用余额 ¥${nextBalance.toLocaleString('zh-CN')}。`)
        return true
      },

      refund: (amount, note) => {
        if (!Number.isFinite(amount) || amount <= 0) return false
        const s = get()
        if (amount > s.account.balance) return false
        const nextBalance = s.account.balance - amount
        const tx: Transaction = {
          id: uid('tx'),
          timestamp: s.lastTick,
          type: 'refund',
          amount: -amount,
          balanceAfter: nextBalance,
          description: note?.trim() || '账户余额原路退款',
        }
        set({
          account: {
            ...s.account,
            balance: nextBalance,
            totalRefund: (s.account.totalRefund ?? 0) + amount,
          },
          transactions: cap([...s.transactions, tx], MAX_TRANSACTIONS),
        })
        get().log('账户退款', `发起退款 ¥${amount.toLocaleString('zh-CN')}，余额已扣减。`)
        return true
      },

      freezeBudget: (amount, note, campaignId) => {
        if (!Number.isFinite(amount) || amount <= 0) return false
        const s = get()
        if (amount > s.account.balance) return false
        const nextBalance = s.account.balance - amount
        const nextFrozen = (s.account.frozenBalance ?? 0) + amount
        const tx: Transaction = {
          id: uid('tx'),
          timestamp: s.lastTick,
          type: 'budget_freeze',
          amount: -amount,
          balanceAfter: nextBalance,
          campaignId,
          description: note?.trim() || '投放预算专项冻结',
        }
        set({
          account: { ...s.account, balance: nextBalance, frozenBalance: nextFrozen },
          transactions: cap([...s.transactions, tx], MAX_TRANSACTIONS),
        })
        get().log('预算冻结', `冻结专项预算 ¥${amount.toLocaleString('zh-CN')}，当前总冻结 ¥${nextFrozen.toLocaleString('zh-CN')}。`, campaignId)
        return true
      },

      releaseBudget: (amount, note, campaignId) => {
        if (!Number.isFinite(amount) || amount <= 0) return false
        const s = get()
        const curFrozen = s.account.frozenBalance ?? 0
        if (amount > curFrozen) return false
        const nextBalance = s.account.balance + amount
        const nextFrozen = curFrozen - amount
        const tx: Transaction = {
          id: uid('tx'),
          timestamp: s.lastTick,
          type: 'budget_release',
          amount,
          balanceAfter: nextBalance,
          campaignId,
          description: note?.trim() || '冻结预算释放回可用余额',
        }
        set({
          account: { ...s.account, balance: nextBalance, frozenBalance: nextFrozen },
          transactions: cap([...s.transactions, tx], MAX_TRANSACTIONS),
        })
        get().log('预算释放', `释放冻结预算 ¥${amount.toLocaleString('zh-CN')} 回可用余额。`, campaignId)
        return true
      },

      adjustAccount: (amount, note) => {
        if (!Number.isFinite(amount) || amount === 0) return false
        const s = get()
        if (s.account.balance + amount < 0) return false
        const nextBalance = s.account.balance + amount
        const tx: Transaction = {
          id: uid('tx'),
          timestamp: s.lastTick,
          type: 'adjustment',
          amount,
          balanceAfter: nextBalance,
          description: note?.trim() || (amount > 0 ? '平台返点/激励调账' : '异常流量扣款调账'),
        }
        set({
          account: {
            ...s.account,
            balance: nextBalance,
            totalAdjustment: (s.account.totalAdjustment ?? 0) + amount,
          },
          transactions: cap([...s.transactions, tx], MAX_TRANSACTIONS),
        })
        get().log('账户调账', `账户调账 ${amount > 0 ? '+' : ''}¥${amount.toLocaleString('zh-CN')}（${tx.description}）。`)
        return true
      },

      saveDraft: (draft) => set({ savedDraft: draft }),

      loadSamplePortfolio: () => {
        const s = get()
        const simDate = dateKey(s.lastTick)
        const pickM = (idx: number) => MERCHANTS[idx % MERCHANTS.length]
        const goodCreative = (ind: Campaign['industry']) =>
          CREATIVES.filter((c) => c.industry === ind).sort((a, b) => b.quality - a.quality)[0]?.id ?? CREATIVES[0].id
        const weakCreative = [...CREATIVES].sort((a, b) => a.quality - b.quality)[0].id

        const m1 = pickM(0) // 餐饮优质
        const m2 = pickM(19) // 酒店民宿
        const m3 = pickM(34) // 美容美发
        const m4 = pickM(5) // 餐饮粗放对照
        const m5 = pickM(12) // 休闲娱乐暂停

        const samples: { draft: CampaignDraft; status?: CampaignStatus }[] = [
          {
            draft: {
              name: `${m1.name} · 午晚高峰团购放量`,
              accountId: 'acc-food',
              adGroupName: '高潜美食人群-3km精准',
              merchantId: m1.id,
              goal: '团购套餐推广',
              promotionObject: '团购套餐',
              productId: m1.products[0]?.id,
              industry: m1.industry,
              regionMode: 'city',
              regions: [`${m1.province}/${m1.city}`],
              targeting: {
                ageMin: 22, ageMax: 40, gender: '不限', consumption: '中',
                interests: INDUSTRY_BENCHMARK[m1.industry].interestPool.slice(0, 3),
                intents: ALL_INTENTS.slice(0, 3),
                activeHours: Array.from({ length: 24 }, (_, i) => i),
                customAudience: true, radiusKm: 5,
              },
              dailyBudget: 280000, totalBudget: 15000000,
              bidType: 'auto', bidAmount: 2.2, targetCpa: Math.round(INDUSTRY_BENCHMARK[m1.industry].avgTicket / 3.4),
              budgetMode: 'peak', deliverySpeed: 'standard', costControl: 'balanced',
              startDate: simDate, endDate: shiftDate(simDate, 30),
              creativeIds: [goodCreative(m1.industry)],
            },
          },
          {
            draft: {
              name: `${m2.name} · 周末度假房型引流`,
              accountId: 'acc-travel',
              adGroupName: '高消费商旅人群组',
              merchantId: m2.id,
              goal: '门店推广',
              promotionObject: '门店',
              productId: m2.products[0]?.id,
              industry: m2.industry,
              regionMode: 'city',
              regions: [`${m2.province}/${m2.city}`],
              targeting: {
                ageMin: 25, ageMax: 48, gender: '不限', consumption: '高',
                interests: INDUSTRY_BENCHMARK[m2.industry].interestPool.slice(0, 3),
                intents: ALL_INTENTS.slice(0, 3),
                activeHours: Array.from({ length: 24 }, (_, i) => i),
                customAudience: true, radiusKm: 10,
              },
              dailyBudget: 200000, totalBudget: 12000000,
              bidType: 'manual', bidAmount: 2.8, targetCpa: 160,
              budgetMode: 'uniform', deliverySpeed: 'standard', costControl: 'balanced',
              startDate: simDate, endDate: shiftDate(simDate, 30),
              creativeIds: [goodCreative(m2.industry)],
            },
          },
          {
            draft: {
              name: `${m3.name} · 直播间专享卡拉新`,
              accountId: 'acc-travel',
              adGroupName: '25-42女性美业兴趣组',
              merchantId: m3.id,
              goal: '直播间推广',
              promotionObject: '直播间',
              productId: m3.products[0]?.id,
              industry: m3.industry,
              regionMode: 'city',
              regions: [`${m3.province}/${m3.city}`],
              targeting: {
                ageMin: 23, ageMax: 42, gender: '女', consumption: '高',
                interests: INDUSTRY_BENCHMARK[m3.industry].interestPool.slice(0, 3),
                intents: ALL_INTENTS.slice(0, 3),
                activeHours: Array.from({ length: 24 }, (_, i) => i),
                customAudience: true, radiusKm: 6,
              },
              dailyBudget: 160000, totalBudget: 9000000,
              bidType: 'auto', bidAmount: 2.5, targetCpa: Math.round(INDUSTRY_BENCHMARK[m3.industry].avgTicket / 3.1),
              budgetMode: 'peak', deliverySpeed: 'accelerated', costControl: 'max_conversion',
              startDate: simDate, endDate: shiftDate(simDate, 25),
              creativeIds: [goodCreative(m3.industry)],
            },
          },
          {
            draft: {
              name: `${m4.name} · 宽定向高出价测款（低效对照）`,
              accountId: 'acc-main',
              adGroupName: '全国通投泛人群测款',
              merchantId: m4.id,
              goal: '短视频推广',
              promotionObject: '短视频素材',
              industry: m4.industry,
              regionMode: 'nationwide',
              regions: [],
              targeting: {
                ageMin: 18, ageMax: 65, gender: '不限', consumption: '不限',
                interests: [], intents: [],
                activeHours: Array.from({ length: 24 }, (_, i) => i),
                customAudience: false, radiusKm: 30,
              },
              dailyBudget: 120000, totalBudget: 5000000,
              bidType: 'manual', bidAmount: 6.5, targetCpa: 120,
              budgetMode: 'uniform', deliverySpeed: 'accelerated', costControl: 'max_conversion',
              startDate: simDate, endDate: shiftDate(simDate, 20),
              creativeIds: [weakCreative],
            },
          },
          {
            draft: {
              name: `${m5.name} · 晚间休闲娱乐备选计划`,
              accountId: 'acc-main',
              adGroupName: '周末夜间休闲组',
              merchantId: m5.id,
              goal: '获取线索',
              promotionObject: '门店',
              industry: m5.industry,
              regionMode: 'city',
              regions: [`${m5.province}/${m5.city}`],
              targeting: {
                ageMin: 20, ageMax: 35, gender: '不限', consumption: '中',
                interests: INDUSTRY_BENCHMARK[m5.industry].interestPool.slice(0, 2),
                intents: ALL_INTENTS.slice(0, 2),
                activeHours: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23],
                customAudience: false, radiusKm: 8,
              },
              dailyBudget: 80000, totalBudget: 4000000,
              bidType: 'auto', bidAmount: 1.8, targetCpa: 95,
              budgetMode: 'peak', deliverySpeed: 'standard', costControl: 'strict',
              startDate: simDate, endDate: shiftDate(simDate, 30),
              creativeIds: [goodCreative(m5.industry)],
            },
            status: 'paused',
          },
        ]

        for (const item of samples) {
          const id = get().createCampaign(item.draft)
          if (item.status && item.status !== 'active') {
            get().changeStatus(id, item.status)
          }
        }

        // 预演 18 个模拟小时，立即呈现真实的多日/多小时差异化投放曲线
        const wasPaused = get().paused
        set({ paused: false })
        for (let i = 0; i < 18; i++) get().tick()
        get().refreshSuggestions()
        set({ paused: wasPaused })
        get().log('加载示例组合', '已创建 5 个差异化示例推广计划并预演 18 小时投放数据。')
      },

      resetAll: () => {
        set(makeInitialState())
      },
    }),
    {
      name: 'ocean-local-push-sim-v1',
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        const st = (persistedState ?? {}) as Partial<SimState>
        if (version < 2) {
          const base = makeInitialState()
          return {
            ...base,
            ...st,
            adAccounts: st.adAccounts ?? base.adAccounts,
            activeAccountId: st.activeAccountId ?? 'all',
            hourlySnapshots: st.hourlySnapshots ?? [],
            savedDraft: st.savedDraft ?? null,
            account: {
              ...base.account,
              ...(st.account ?? {}),
              frozenBalance: st.account?.frozenBalance ?? 0,
              totalRecharge: st.account?.totalRecharge ?? 0,
              totalRefund: st.account?.totalRefund ?? 0,
              totalAdjustment: st.account?.totalAdjustment ?? 0,
            },
          }
        }
        return st as SimState
      },
      partialize: (s) => ({
        adAccounts: s.adAccounts,
        activeAccountId: s.activeAccountId,
        account: s.account,
        campaigns: s.campaigns,
        transactions: s.transactions,
        dailyReports: s.dailyReports,
        hourlySnapshots: s.hourlySnapshots,
        dailyCampaignMetrics: s.dailyCampaignMetrics,
        cityStats: s.cityStats,
        hourStats: s.hourStats,
        suggestions: s.suggestions,
        logs: s.logs,
        events: s.events,
        competitors: s.competitors,
        savedDraft: s.savedDraft,
        lastTick: s.lastTick,
        simDays: s.simDays,
        paused: s.paused,
        speed: s.speed,
      } as SimState),
    },
  ),
)
