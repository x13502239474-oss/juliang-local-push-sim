import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Campaign, CampaignStatus, DailyCampaignMetric, DailyReport, Metrics, OperationLog,
  SimState, Suggestion, Transaction,
} from '@/types'
import { COMPETITORS } from '@/data/competitors'
import { getMerchant } from '@/data/merchants'
import { HOUR_MS, DAY_MS, SIM_START, dateKey, hourOf } from '@/utils/date'
import { emptyMetrics, runSimulationHour } from '@/engine/simulation'
import { generateSuggestions } from '@/engine/suggestions'

export type CampaignDraft = Pick<
  Campaign,
  'name' | 'merchantId' | 'goal' | 'industry' | 'regionMode' | 'regions' |
  'targeting' | 'dailyBudget' | 'totalBudget' | 'bidType' | 'bidAmount' |
  'targetCpa' | 'budgetMode' | 'startDate' | 'endDate' | 'creativeIds'
>

export interface SimStore extends SimState {
  tick: () => void
  setPaused: (paused: boolean) => void
  setSpeed: (speed: number) => void
  createCampaign: (draft: CampaignDraft) => string
  updateCampaign: (id: string, patch: Partial<Campaign>) => void
  changeStatus: (id: string, status: CampaignStatus) => void
  deleteCampaign: (id: string) => void
  duplicateCampaign: (id: string) => string
  batchStatus: (ids: string[], status: CampaignStatus) => void
  batchDelete: (ids: string[]) => void
  handleSuggestion: (id: string, accept: boolean) => void
  refreshSuggestions: () => void
  resetAll: () => void
  log: (action: string, detail: string, campaignId?: string) => void
}

const MAX_TRANSACTIONS = 12000
const MAX_LOGS = 500
const MAX_EVENTS = 200
const MAX_SUGGESTIONS = 200

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function makeInitialState(): SimState {
  return {
    account: {
      initialCapital: 100_000_000,
      balance: 100_000_000,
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
    date, spend: 0, transactionAmount: 0, orders: 0, settlement: 0,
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

      tick: () => {
        const s = get()
        if (s.paused) return

        const simTime = s.lastTick + HOUR_MS
        const date = dateKey(simTime)
        const todaySpentMap: Record<string, number> = {}
        for (const m of s.dailyCampaignMetrics) {
          if (m.date === date) todaySpentMap[m.campaignId] = (todaySpentMap[m.campaignId] ?? 0) + m.spend
        }

        const outcome = runSimulationHour({ state: s, simTime, todaySpentMap })

        // 资金流水：每笔收支都记录余额变化
        const transactions: Transaction[] = []
        let runningBalance = s.account.balance
        const push = (
          type: Transaction['type'], amount: number, description: string,
          campaignId?: string, merchantId?: string,
        ) => {
          runningBalance = Math.max(0, runningBalance + amount)
          transactions.push({
            id: uid('tx'), timestamp: simTime, type, amount,
            balanceAfter: runningBalance, description, campaignId, merchantId,
          })
        }

        for (const r of outcome.results) {
          const campaign = s.campaigns.find((c) => c.id === r.campaignId)
          if (!campaign) continue
          const merchant = getMerchant(campaign.merchantId)
          push('ad_spend', -r.spend, `${campaign.name} · 广告消耗`, campaign.id, merchant?.id)
          if (r.settlement > 0) push('settlement', r.settlement, `${campaign.name} · 商家成交分成`, campaign.id, merchant?.id)
          if (r.agencyFee > 0) push('agency_fee', r.agencyFee, `${campaign.name} · 广告代理服务费`, campaign.id, merchant?.id)
          if (r.operatingCost > 0) push('operating_cost', -r.operatingCost, `${campaign.name} · 运营成本`, campaign.id, merchant?.id)
        }

        // 更新计划累计指标与状态
        const campaigns = s.campaigns.map((c) => {
          const r = outcome.results.find((x) => x.campaignId === c.id)
          if (!r) return c
          const newSpend = c.metrics.spend + r.spend
          return {
            ...c,
            metrics: addMetrics(c.metrics, r.metrics),
            status: newSpend >= c.totalBudget ? ('completed' as CampaignStatus) : c.status,
            updatedAt: simTime,
          }
        }) as Campaign[]

        // 更新日维度计划指标（每个计划每天一条，持续累加）
        const dailyCampaignMetrics = [...s.dailyCampaignMetrics]
        for (const r of outcome.results) {
          const idx = dailyCampaignMetrics.findIndex((m) => m.date === date && m.campaignId === r.campaignId)
          if (idx >= 0) dailyCampaignMetrics[idx] = mergeMetric(dailyCampaignMetrics[idx], r.metrics)
          else dailyCampaignMetrics.push({ date, campaignId: r.campaignId, ...r.metrics })
        }

        // 城市与时段维度统计（来自每次竞价实际命中的城市与小时）
        const cityStats = { ...s.cityStats }
        const hourStats = { ...s.hourStats }
        const hourKey = String(hourOf(simTime))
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

        // 更新账户总账
        const a = s.account
        const account = {
          ...a,
          balance: Math.max(0, a.balance - t.spend + t.settlement + t.agencyFee - t.operatingCost),
          totalAdSpend: a.totalAdSpend + t.spend,
          totalTransactionAmount: a.totalTransactionAmount + t.gmv,
          totalOrders: a.totalOrders + Math.round(t.orders),
          totalSettlement: a.totalSettlement + t.settlement,
          totalAgencyFee: a.totalAgencyFee + t.agencyFee,
          totalOperatingCost: a.totalOperatingCost + t.operatingCost,
        }
        account.totalProfit = account.totalSettlement + account.totalAgencyFee - account.totalAdSpend - account.totalOperatingCost

        const newLogs: OperationLog[] = outcome.newEvent
          ? [{ id: uid('log'), timestamp: simTime, action: '市场事件', detail: `${outcome.newEvent.name}：${outcome.newEvent.description}` }]
          : []
        const completed = campaigns.filter((c, i) => c.status === 'completed' && s.campaigns[i].status !== 'completed')
        for (const c of completed) {
          newLogs.push({ id: uid('log'), timestamp: simTime, action: '计划完成', detail: `${c.name} 总预算已耗尽，自动停止投放。`, campaignId: c.id })
        }

        const nextState: SimState = {
          ...s,
          account,
          campaigns,
          transactions: cap([...s.transactions, ...transactions], MAX_TRANSACTIONS),
          dailyReports,
          dailyCampaignMetrics,
          cityStats,
          hourStats,
          events: cap(outcome.newEvent ? [...s.events, outcome.newEvent] : s.events, MAX_EVENTS),
          logs: cap([...s.logs, ...newLogs], MAX_LOGS),
          lastTick: simTime,
          simDays: Math.floor((simTime - SIM_START) / DAY_MS),
        }

        // 每 6 小时刷新一次优化建议
        if (hourOf(simTime) % 6 === 0) {
          const fresh = generateSuggestions(nextState)
          const keys = new Set(nextState.suggestions.filter((x) => x.status === 'pending').map((x) => `${x.campaignId}:${x.type}`))
          const additions = fresh.filter((x) => !keys.has(`${x.campaignId}:${x.type}`))
          nextState.suggestions = cap([...nextState.suggestions, ...additions], MAX_SUGGESTIONS)
        }

        set(nextState)
      },

      createCampaign: (draft) => {
        const now = Date.now()
        const id = uid('cmp')
        const campaign: Campaign = {
          ...draft,
          id,
          status: 'active',
          metrics: emptyMetrics(),
          createdAt: now,
          updatedAt: now,
          lastRunAt: 0,
          totalDaysRun: 0,
        }
        set((s) => ({ campaigns: [campaign, ...s.campaigns] }))
        get().log('创建计划', `新建推广计划「${draft.name}」，日预算 ¥${draft.dailyBudget.toLocaleString('zh-CN')}。`, id)
        return id
      },

      updateCampaign: (id, patch) => {
        set((s) => ({
          campaigns: s.campaigns.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c)),
        }))
        const keys = Object.keys(patch).join('、')
        get().log('编辑计划', `修改计划设置：${keys}。`, id)
      },

      changeStatus: (id, status) => {
        set((s) => ({
          campaigns: s.campaigns.map((c) => (c.id === id ? { ...c, status, updatedAt: Date.now() } : c)),
        }))
        const label = { active: '恢复投放', paused: '暂停投放', completed: '标记完成', deleted: '删除' }[status]
        get().log(label, `计划状态已变更为「${label}」。`, id)
      },

      deleteCampaign: (id) => {
        const name = get().campaigns.find((c) => c.id === id)?.name ?? ''
        set((s) => ({ campaigns: s.campaigns.filter((c) => c.id !== id) }))
        get().log('删除计划', `已删除计划「${name}」，历史数据保留在财务流水中。`, id)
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
          createdAt: Date.now(),
          updatedAt: Date.now(),
          lastRunAt: 0,
          totalDaysRun: 0,
          targeting: { ...source.targeting, interests: [...source.targeting.interests], intents: [...source.targeting.intents], activeHours: [...source.targeting.activeHours] },
          regions: [...source.regions],
          creativeIds: [...source.creativeIds],
        }
        set({ campaigns: [copy, ...s.campaigns] })
        get().log('复制计划', `由「${source.name}」复制生成新计划，状态为已暂停。`, newId)
        return newId
      },

      batchStatus: (ids, status) => {
        set((s) => ({
          campaigns: s.campaigns.map((c) => (ids.includes(c.id) ? { ...c, status, updatedAt: Date.now() } : c)),
        }))
        get().log('批量操作', `${ids.length} 个计划状态已批量变更为「${status === 'active' ? '投放中' : '已暂停'}」。`)
      },

      batchDelete: (ids) => {
        set((s) => ({ campaigns: s.campaigns.filter((c) => !ids.includes(c.id)) }))
        get().log('批量删除', `已批量删除 ${ids.length} 个计划。`)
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

      resetAll: () => {
        set(makeInitialState())
      },
    }),
    {
      name: 'ocean-local-push-sim-v1',
      version: 1,
      partialize: (s) => ({
        account: s.account,
        campaigns: s.campaigns,
        transactions: s.transactions,
        dailyReports: s.dailyReports,
        dailyCampaignMetrics: s.dailyCampaignMetrics,
        cityStats: s.cityStats,
        hourStats: s.hourStats,
        suggestions: s.suggestions,
        logs: s.logs,
        events: s.events,
        competitors: s.competitors,
        lastTick: s.lastTick,
        simDays: s.simDays,
        paused: s.paused,
        speed: s.speed,
      } as SimState),
    },
  ),
)
