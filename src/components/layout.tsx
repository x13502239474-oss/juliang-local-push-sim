import { useMemo, useState } from 'react'
import {
  LayoutDashboard, Megaphone, PlusCircle, BarChart3, Lightbulb,
  Building2, Wallet, Pause, Play, RotateCcw, Clock3, ChevronRight, Zap,
  Bell, HelpCircle, ChevronDown, PanelLeftClose, PanelLeftOpen, CheckCircle2,
  AlertTriangle, ShieldCheck, Layers,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore, type PageKey } from '@/store/useUiStore'
import { dateKey, hourOf } from '@/utils/date'
import { fmtCompact, fmtMoney, safeDiv } from '@/utils/format'
import { activeEvents, eventSummary } from '@/engine/events'
import { detectAnomalies } from '@/engine/anomalies'
import { Modal } from '@/components/ui'

interface NavSection {
  key: string
  label: string
  items: { label: string; page: PageKey; icon: LucideIcon }[]
}

const SIDEBAR_SECTIONS: NavSection[] = [
  {
    key: 'home',
    label: '工作台',
    items: [{ label: '投放总览', page: 'dashboard', icon: LayoutDashboard }],
  },
  {
    key: 'delivery',
    label: '推广投放',
    items: [
      { label: '推广管理', page: 'campaigns', icon: Megaphone },
      { label: '新建推广计划', page: 'create', icon: PlusCircle },
    ],
  },
  {
    key: 'data',
    label: '数据与优化',
    items: [
      { label: '数据报表', page: 'reports', icon: BarChart3 },
      { label: '优化中心', page: 'optimization', icon: Lightbulb },
    ],
  },
  {
    key: 'assets',
    label: '资产与财务',
    items: [
      { label: '财务中心', page: 'finance', icon: Wallet },
      { label: '商家与门店库', page: 'merchants', icon: Building2 },
    ],
  },
]

export function TopBar() {
  const navigate = useUiStore((s) => s.navigate)
  const helpOpen = useUiStore((s) => s.helpOpen)
  const setHelpOpen = useUiStore((s) => s.setHelpOpen)
  const notifOpen = useUiStore((s) => s.notifOpen)
  const setNotifOpen = useUiStore((s) => s.setNotifOpen)
  const readNotifIds = useUiStore((s) => s.readNotifIds)
  const markNotifsRead = useUiStore((s) => s.markNotifsRead)
  const askConfirm = useUiStore((s) => s.askConfirm)
  const showToast = useUiStore((s) => s.showToast)

  const state = useSimStore()
  const { paused, setPaused, speed, setSpeed, lastTick, resetAll, adAccounts, activeAccountId, setActiveAccount } = state

  const [acctMenuOpen, setAcctMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const anomalies = useMemo(() => detectAnomalies(state), [state])
  const eventsNow = useMemo(() => activeEvents(state.events, lastTick), [state.events, lastTick])
  const notifItems = useMemo(() => [
    ...anomalies.map((a) => ({ id: a.id, title: a.title, desc: a.detail, severity: a.severity, campaignId: a.campaignId })),
    ...eventsNow.map((e) => ({ id: e.id, title: `市场动态：${e.name}`, desc: `${e.description}（${eventSummary(e)}）`, severity: 'low' as const, campaignId: undefined })),
  ], [anomalies, eventsNow])
  const unreadCount = notifItems.filter((n) => !readNotifIds.includes(n.id)).length

  const currentAccount = adAccounts.find((a) => a.id === activeAccountId)

  return (
    <header className="h-[52px] bg-[#161b26] text-white border-b border-[#252c3b] flex items-center px-4 shrink-0 z-30">
      {/* Brand */}
      <button onClick={() => navigate('dashboard')} className="flex items-center gap-2.5 mr-6 select-none text-left">
        <div className="w-7 h-7 rounded bg-brand-500 flex items-center justify-center text-white font-bold text-[14px]">推</div>
        <div className="leading-tight">
          <div className="text-[14px] font-semibold tracking-tight text-white">巨量本地推</div>
          <div className="text-[10px] text-[#8f959e]">Ocean Local Engine · 模拟后台</div>
        </div>
      </button>

      {/* Account Switcher */}
      <div className="relative">
        <button
          onClick={() => { setAcctMenuOpen(!acctMenuOpen); setUserMenuOpen(false); setNotifOpen(false) }}
          className="h-8 px-2.5 rounded bg-[#222938] hover:bg-[#2a3346] border border-[#303a4f] flex items-center gap-2 text-[12px] text-[#e5e6eb]"
        >
          <Layers size={13} className="text-brand-500 shrink-0" />
          <span className="max-w-[165px] truncate">{currentAccount ? currentAccount.name : '全部广告账户（汇总）'}</span>
          <ChevronDown size={13} className="text-[#8f959e]" />
        </button>
        {acctMenuOpen && (
          <div className="absolute left-0 top-10 w-[280px] bg-white text-ink-900 rounded-md shadow-pop border border-line py-1.5 z-50">
            <div className="px-3 py-1 text-[11px] text-ink-400">切换广告账户视角</div>
            <button
              onClick={() => { setActiveAccount('all'); setAcctMenuOpen(false); showToast('已切换至全部广告账户汇总视角', 'info') }}
              className={`w-full px-3 py-2 text-left text-[12px] hover:bg-[#f7f8fa] flex items-center justify-between ${activeAccountId === 'all' ? 'bg-brand-50 text-brand-500 font-medium' : ''}`}
            >
              <div>
                <div>全部广告账户（汇总）</div>
                <div className="text-[10px] text-ink-400">查看全部 {adAccounts.length} 个代理投放户</div>
              </div>
              {activeAccountId === 'all' && <CheckCircle2 size={14} />}
            </button>
            <div className="my-1 border-t border-line" />
            {adAccounts.map((acc) => (
              <button
                key={acc.id}
                onClick={() => { setActiveAccount(acc.id); setAcctMenuOpen(false); showToast(`已切换至「${acc.name}」`, 'info') }}
                className={`w-full px-3 py-2 text-left text-[12px] hover:bg-[#f7f8fa] flex items-center justify-between ${activeAccountId === acc.id ? 'bg-brand-50 text-brand-500 font-medium' : ''}`}
              >
                <div className="min-w-0">
                  <div className="truncate">{acc.name}</div>
                  <div className="text-[10px] text-ink-400 num">ID: {acc.advertiserId} · {acc.region}</div>
                </div>
                {activeAccountId === acc.id && <CheckCircle2 size={14} className="shrink-0" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right controls */}
      <div className="ml-auto flex items-center gap-3">
        {/* Sim Clock */}
        <div className="flex items-center gap-1.5 px-2.5 h-8 rounded bg-[#222938] text-[12px] text-[#c9cdd4]">
          <Clock3 size={13} className={paused ? 'text-[#8f959e]' : 'text-[#00b42a]'} />
          <span className="num text-white">{dateKey(lastTick)} {String(hourOf(lastTick)).padStart(2, '0')}:00</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#2c3548] text-[#9aa4b2]">
            {paused ? '已暂停' : speed === 1 ? '实时' : `${speed}×加速`}
          </span>
        </div>

        {/* Play/Pause */}
        <button
          onClick={() => setPaused(!paused)}
          className={`flex items-center gap-1.5 h-8 px-3 rounded text-[12px] font-medium transition-colors ${paused ? 'bg-brand-500 text-white hover:bg-brand-600' : 'bg-[#ff7d00] text-white hover:bg-[#e86f00]'}`}
        >
          {paused ? <Play size={13} fill="currentColor" /> : <Pause size={13} fill="currentColor" />}
          {paused ? '开始投放' : '暂停投放'}
        </button>

        {/* Speed */}
        <div className="flex items-center rounded bg-[#222938] border border-[#303a4f] overflow-hidden">
          {[1, 2, 4, 8].map((v) => (
            <button
              key={v}
              onClick={() => setSpeed(v)}
              className={`h-7 px-2 text-[11px] num transition-colors ${speed === v ? 'bg-brand-500 text-white font-semibold' : 'text-[#9aa4b2] hover:text-white'}`}
              title={v === 1 ? '实时模式 (2秒/模拟小时)' : `${v}× 加速模式`}
            >
              {v}×
            </button>
          ))}
        </div>

        {/* Notification Center */}
        <div className="relative">
          <button
            onClick={() => {
              const next = !notifOpen
              setNotifOpen(next)
              setAcctMenuOpen(false)
              setUserMenuOpen(false)
              if (next && notifItems.length) markNotifsRead(notifItems.map((n) => n.id))
            }}
            className="relative p-1.5 rounded text-[#c9cdd4] hover:text-white hover:bg-[#222938]"
            title="通知与异常提醒"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#f53f3f] text-white text-[10px] flex items-center justify-center num">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-10 w-[360px] bg-white text-ink-900 rounded-md shadow-pop border border-line z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-line bg-[#f7f8fa]">
                <span className="text-[13px] font-semibold">通知中心（{notifItems.length}）</span>
                <button className="text-[11px] text-brand-500 hover:underline" onClick={() => setNotifOpen(false)}>关闭</button>
              </div>
              <div className="max-h-[340px] overflow-auto divide-y divide-line">
                {notifItems.length ? notifItems.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => { if (n.campaignId) navigate('detail', n.campaignId); setNotifOpen(false) }}
                    className={`px-4 py-3 text-left ${n.campaignId ? 'cursor-pointer hover:bg-[#f7f8fa]' : ''}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle size={13} className={n.severity === 'high' ? 'text-[#f53f3f]' : n.severity === 'medium' ? 'text-[#ff7d00]' : 'text-brand-500'} />
                      <span className="text-[12px] font-medium text-ink-900">{n.title}</span>
                    </div>
                    <p className="text-[11px] text-ink-500 mt-1 leading-4">{n.desc}</p>
                  </div>
                )) : (
                  <div className="py-10 text-center text-[12px] text-ink-400">当前账户运行平稳，暂无异常通知</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Help Center */}
        <button
          onClick={() => setHelpOpen(true)}
          className="p-1.5 rounded text-[#c9cdd4] hover:text-white hover:bg-[#222938]"
          title="帮助中心"
        >
          <HelpCircle size={16} />
        </button>

        {/* User Account Menu */}
        <div className="relative">
          <button
            onClick={() => { setUserMenuOpen(!userMenuOpen); setAcctMenuOpen(false); setNotifOpen(false) }}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded hover:bg-[#222938]"
          >
            <div className="w-7 h-7 rounded-full bg-brand-500/20 border border-brand-500/50 text-[#8bb4ff] flex items-center justify-center text-[12px] font-semibold">操</div>
            <ChevronDown size={12} className="text-[#8f959e]" />
          </button>
          {userMenuOpen && (
            <div className="absolute right-0 top-10 w-[220px] bg-white text-ink-900 rounded-md shadow-pop border border-line py-1.5 z-50">
              <div className="px-3.5 py-2 border-b border-line">
                <div className="text-[13px] font-semibold">高级投放操盘手</div>
                <div className="text-[11px] text-ink-400 mt-0.5">巨量本地推认证代理商</div>
              </div>
              <button
                onClick={() => { setUserMenuOpen(false); navigate('finance') }}
                className="w-full px-3.5 py-2 text-left text-[12px] text-ink-700 hover:bg-[#f7f8fa] flex items-center gap-2"
              >
                <Wallet size={14} className="text-ink-400" />账户资金与充值
              </button>
              <button
                onClick={() => { setUserMenuOpen(false); setHelpOpen(true) }}
                className="w-full px-3.5 py-2 text-left text-[12px] text-ink-700 hover:bg-[#f7f8fa] flex items-center gap-2"
              >
                <ShieldCheck size={14} className="text-ink-400" />系统口径与帮助
              </button>
              <div className="my-1 border-t border-line" />
              <button
                onClick={() => {
                  setUserMenuOpen(false)
                  askConfirm({
                    title: '确认重置全部数据？',
                    message: '此操作将清空所有广告计划、资金流水、报表与商家投放数据，账户恢复为 1 亿元初始资金。\n\n该操作不可撤销。',
                    confirmText: '确认重置',
                    danger: true,
                    onConfirm: () => { resetAll(); navigate('dashboard'); showToast('数据已重置，账户恢复 1 亿元初始状态') },
                  })
                }}
                className="w-full px-3.5 py-2 text-left text-[12px] text-[#f53f3f] hover:bg-[#fff1f0] flex items-center gap-2"
              >
                <RotateCcw size={14} />重置全部模拟数据
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Help Center Modal */}
      <Modal open={helpOpen} title="巨量本地推模拟器 · 帮助与口径说明" onClose={() => setHelpOpen(false)} width={600}>
        <div className="space-y-4 text-[13px] text-ink-700 leading-6">
          <div>
            <h4 className="font-semibold text-ink-900 mb-1">1. 核心投放与竞价逻辑</h4>
            <p className="text-[12px] text-ink-500">
              系统按模拟小时推进竞价：综合出价、素材质量分、人群定向精准度、门店评分、营销目标系数、竞争对手出价与实时市场事件计算胜率与点击成本（CPC），并沿「展示 → 点击 → 咨询 → 下单 → 支付 → 核销」六段漏斗生成真实一致的业务数据。
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-ink-900 mb-1">2. 账户资金与守恒公式</h4>
            <p className="text-[12px] text-ink-500">
              初始资金 ¥100,000,000。所有广告消耗、商家成交分成、代理服务费、运营成本、充值、退款、预算冻结/释放与调账均逐笔写入流水，严格满足：
              <code className="block mt-1 p-2 rounded bg-[#f7f8fa] text-ink-900 text-[11px]">
                可用余额 + 冻结预算 = 初始资金 + 累计充值 - 累计退款 + 累计调账 + 累计净利润
              </code>
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-ink-900 mb-1">3. 计划状态流转说明</h4>
            <p className="text-[12px] text-ink-500">
              支持未开始、审核中、审核未通过、投放中、已暂停、预算不足、已结束 7 种真实业务状态。日预算耗尽后自动置为「预算不足」，次日自动恢复；总预算耗尽或到达结束日期后自动「已结束」。
            </p>
          </div>
        </div>
      </Modal>
    </header>
  )
}

export function AccountStrip() {
  const account = useSimStore((s) => s.account)
  const reports = useSimStore((s) => s.dailyReports)
  const campaigns = useSimStore((s) => s.campaigns)
  const lastTick = useSimStore((s) => s.lastTick)
  const events = useSimStore((s) => s.events)
  const navigate = useUiStore((s) => s.navigate)

  const today = dateKey(lastTick)
  const report = reports.find((r) => r.date === today)
  const roi = safeDiv(account.totalTransactionAmount, account.totalAdSpend)
  const active = activeEvents(events, lastTick)
  const activeDailyBudget = campaigns.filter((c) => c.status === 'active' || c.status === 'budget_exhausted').reduce((s, c) => s + c.dailyBudget, 0)
  const budgetRate = safeDiv(report?.spend ?? 0, activeDailyBudget)

  const items = [
    { label: '可用余额', value: fmtMoney(account.balance, 2), cls: 'text-ink-900', sub: account.frozenBalance > 0 ? `冻结 ${fmtCompact(account.frozenBalance)}` : `初始 ${fmtCompact(account.initialCapital)}`, onClick: () => navigate('finance') },
    { label: '今日消耗', value: fmtMoney(report?.spend ?? 0, 2), cls: 'text-[#f53f3f]', sub: `预算使用 ${(budgetRate * 100).toFixed(1)}%` },
    { label: '今日成交额', value: fmtMoney(report?.transactionAmount ?? 0, 2), cls: 'text-[#00a870]', sub: `累计 ${fmtCompact(account.totalTransactionAmount)}` },
    { label: '综合 ROI', value: roi.toFixed(2), cls: roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]', sub: `累计订单 ${account.totalOrders.toLocaleString('zh-CN')}` },
  ]

  return (
    <div className="h-[54px] bg-white border-b border-line flex items-stretch px-5 shrink-0">
      {items.map((it, i) => (
        <div
          key={it.label}
          onClick={it.onClick}
          className={`flex flex-col justify-center px-5 ${i === 0 ? 'pl-0' : 'border-l border-line'} ${it.onClick ? 'cursor-pointer hover:bg-[#f9fafb]' : ''}`}
        >
          <span className="text-[11px] text-ink-500">{it.label}</span>
          <div className="flex items-baseline gap-2">
            <span className={`text-[16px] font-semibold num ${it.cls}`}>{it.value}</span>
            <span className="text-[10px] text-ink-400 num">{it.sub}</span>
          </div>
        </div>
      ))}
      <div className="ml-auto flex items-center gap-2 max-w-[380px]">
        {active.length > 0 ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#fff7e8] border border-[#ffe4b8] text-[#d46b08] text-[11px]">
            <Zap size={12} className="shrink-0" />
            <span className="truncate">{active[0].name} · {eventSummary(active[0])}</span>
          </div>
        ) : (
          <span className="text-[11px] text-ink-400">大盘平稳 · 实时竞价中</span>
        )}
      </div>
    </div>
  )
}

export function Sidebar() {
  const page = useUiStore((s) => s.page)
  const navigate = useUiStore((s) => s.navigate)
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const setCollapsed = useUiStore((s) => s.setSidebarCollapsed)
  const campaigns = useSimStore((s) => s.campaigns)
  const suggestions = useSimStore((s) => s.suggestions)
  const paused = useSimStore((s) => s.paused)

  const pending = suggestions.filter((s) => s.status === 'pending').length
  const activeCount = campaigns.filter((c) => c.status === 'active').length

  return (
    <aside className={`${collapsed ? 'w-[60px]' : 'w-[208px]'} bg-white border-r border-line shrink-0 flex flex-col transition-all duration-150`}>
      <div className="flex-1 py-2.5 overflow-y-auto">
        {SIDEBAR_SECTIONS.map((sec) => (
          <div key={sec.key} className="mb-2">
            {!collapsed && (
              <div className="px-4 py-1.5 text-[11px] font-medium text-ink-400 tracking-wide">
                {sec.label}
              </div>
            )}
            {sec.items.map((m) => {
              const Icon = m.icon
              const selected = page === m.page || (m.page === 'campaigns' && page === 'detail')
              return (
                <button
                  key={m.page}
                  onClick={() => navigate(m.page)}
                  title={collapsed ? m.label : undefined}
                  className={`w-full h-9 flex items-center ${collapsed ? 'justify-center px-0' : 'gap-2.5 px-4'} text-[13px] transition-colors relative ${selected ? 'bg-brand-50 text-brand-500 font-medium border-r-2 border-brand-500' : 'text-ink-700 hover:bg-[#f7f8fa]'}`}
                >
                  <Icon size={16} className="shrink-0" />
                  {!collapsed && <span className="flex-1 text-left truncate">{m.label}</span>}
                  {!collapsed && m.page === 'campaigns' && activeCount > 0 && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#f2f3f5] text-ink-500 num">{activeCount}</span>
                  )}
                  {!collapsed && m.page === 'optimization' && pending > 0 && (
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#f53f3f] text-white text-[10px] flex items-center justify-center num">{pending}</span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      <div className="border-t border-line p-2.5 text-[11px] text-ink-400">
        {!collapsed && (
          <div className="px-1.5 pb-2 mb-2 border-b border-line/70">
            <div className="flex items-center justify-between mb-0.5">
              <span>模拟引擎状态</span>
              <span className={`flex items-center gap-1 ${paused ? 'text-ink-400' : 'text-[#00a870]'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${paused ? 'bg-ink-400' : 'bg-[#00a870]'}`} />
                {paused ? '已暂停' : '运行中'}
              </span>
            </div>
            <div className="text-[10px] text-ink-400">本地模拟环境，无真实扣费</div>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full h-7 rounded hover:bg-[#f2f3f5] flex items-center justify-center gap-1.5 text-ink-500"
          title={collapsed ? '展开导航栏' : '收起导航栏'}
        >
          {collapsed ? <PanelLeftOpen size={15} /> : <><PanelLeftClose size={15} /><span>收起侧栏</span></>}
        </button>
      </div>
    </aside>
  )
}

export function Breadcrumb({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <div className="flex items-center gap-1 text-[12px] text-ink-400 mb-2.5">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={12} />}
          <button
            type="button"
            className={it.onClick ? 'hover:text-brand-500' : 'text-ink-700 cursor-default'}
            onClick={it.onClick}
          >
            {it.label}
          </button>
        </span>
      ))}
    </div>
  )
}
