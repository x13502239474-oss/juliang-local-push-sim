import type { AnomalyAlert, SimState } from '@/types'
import { INDUSTRY_BENCHMARK } from '@/data/benchmarks'
import { dateKey, hourOf } from '@/utils/date'
import { fmtMoney, safeDiv } from '@/utils/format'

/** 基于真实模拟数据与计划状态实时计算投放异常提醒 */
export function detectAnomalies(state: SimState): AnomalyAlert[] {
  const alerts: AnomalyAlert[] = []
  const today = dateKey(state.lastTick)
  const hour = hourOf(state.lastTick)

  const todaySpentMap: Record<string, number> = {}
  for (const m of state.dailyCampaignMetrics) {
    if (m.date === today) {
      todaySpentMap[m.campaignId] = (todaySpentMap[m.campaignId] ?? 0) + m.spend
    }
  }

  // 1. 账户余额不足预警
  const activeDailyTotal = state.campaigns
    .filter((c) => c.status === 'active')
    .reduce((s, c) => s + c.dailyBudget, 0)
  if (state.account.balance < Math.max(50000, activeDailyTotal * 0.5)) {
    alerts.push({
      id: 'anom-balance-low',
      severity: 'high',
      category: 'balance_low',
      title: '账户可用余额不足',
      detail: `当前可用余额 ${fmtMoney(state.account.balance)}，低于在投计划半日预算需求，请及时充值或释放冻结预算。`,
      metricLabel: fmtMoney(state.account.balance),
    })
  }

  for (const c of state.campaigns) {
    if (c.status === 'deleted' || c.status === 'completed') continue
    const m = c.metrics
    const todaySpent = todaySpentMap[c.id] ?? 0
    const ib = INDUSTRY_BENCHMARK[c.industry]

    // 2. 审核未通过
    if (c.status === 'rejected') {
      alerts.push({
        id: `anom-rejected-${c.id}`,
        severity: 'high',
        category: 'review_rejected',
        title: '计划审核未通过',
        detail: c.reviewNote || '创意文案或定向设置未通过平台审核，请修改后重新提交。',
        campaignId: c.id,
        campaignName: c.name,
        metricLabel: '需修改重提',
      })
      continue
    }

    // 3. 预算不足 / 即将耗尽
    if (c.status === 'budget_exhausted' || (c.status === 'active' && todaySpent >= c.dailyBudget * 0.9)) {
      alerts.push({
        id: `anom-budget-${c.id}`,
        severity: 'high',
        category: 'budget_low',
        title: c.status === 'budget_exhausted' ? '今日预算已耗尽' : '日预算即将耗尽',
        detail: `今日已消耗 ${fmtMoney(todaySpent)} / 日预算 ${fmtMoney(c.dailyBudget)}（${((todaySpent / Math.max(1, c.dailyBudget)) * 100).toFixed(0)}%），可能错失后续流量。`,
        campaignId: c.id,
        campaignName: c.name,
        metricLabel: `${((todaySpent / Math.max(1, c.dailyBudget)) * 100).toFixed(0)}%`,
      })
    } else if (c.status === 'active' && hour < 16 && todaySpent >= c.dailyBudget * 0.65) {
      // 4. 消耗过快
      alerts.push({
        id: `anom-fast-${c.id}`,
        severity: 'medium',
        category: 'fast_spend',
        title: '计划消耗速度过快',
        detail: `尚未到 16:00 已消耗日预算的 ${((todaySpent / Math.max(1, c.dailyBudget)) * 100).toFixed(0)}%，建议切换为均匀投放或适当上调预算。`,
        campaignId: c.id,
        campaignName: c.name,
        metricLabel: `${hour}:00 已耗 ${((todaySpent / Math.max(1, c.dailyBudget)) * 100).toFixed(0)}%`,
      })
    }

    // 5. 点击率明显下降
    const ctr = safeDiv(m.clicks, m.impressions)
    if (c.status === 'active' && m.impressions > 3000 && ctr < ib.baseCtr * 0.62) {
      alerts.push({
        id: `anom-ctr-${c.id}`,
        severity: 'medium',
        category: 'ctr_drop',
        title: '点击率明显低于行业均值',
        detail: `当前 CTR ${(ctr * 100).toFixed(2)}%（行业参考 ${(ib.baseCtr * 100).toFixed(2)}%），建议更换高质素材或优化首帧文案。`,
        campaignId: c.id,
        campaignName: c.name,
        metricLabel: `CTR ${(ctr * 100).toFixed(2)}%`,
      })
    }

    // 6. 转化成本异常升高
    const cpa = safeDiv(m.spend, m.payments)
    const targetRef = c.bidType === 'auto' ? c.targetCpa : ib.avgTicket / 3.2
    if (c.status === 'active' && m.payments >= 5 && cpa > targetRef * 1.45) {
      alerts.push({
        id: `anom-cpa-${c.id}`,
        severity: 'high',
        category: 'cpa_high',
        title: '转化成本异常升高',
        detail: `当前 CPA ¥${cpa.toFixed(1)}，高出参考成本 ¥${targetRef.toFixed(0)} 超过 45%，建议收紧定向或降低出价。`,
        campaignId: c.id,
        campaignName: c.name,
        metricLabel: `CPA ¥${cpa.toFixed(1)}`,
      })
    }

    // 7. 长期无消耗
    if (c.status === 'active' && (c.zeroSpendHours ?? 0) >= 4) {
      alerts.push({
        id: `anom-zero-${c.id}`,
        severity: 'medium',
        category: 'zero_spend',
        title: '计划持续无消耗',
        detail: `已连续 ${c.zeroSpendHours} 个模拟小时未产生曝光/消耗，请检查出价是否过低、投放时段或定向范围是否过窄。`,
        campaignId: c.id,
        campaignName: c.name,
        metricLabel: `${c.zeroSpendHours}h 无消耗`,
      })
    }
  }

  return alerts.sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 }
    return rank[a.severity] - rank[b.severity]
  })
}
