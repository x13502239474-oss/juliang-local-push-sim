import {
  LayoutDashboard, Megaphone, PlusCircle, BarChart3, Lightbulb,
  Building2, Wallet, Pause, Play, RotateCcw, Clock3, ChevronRight, Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore, type PageKey } from '@/store/useUiStore'
import { dateKey, hourOf } from '@/utils/date'
import { fmtCompact, fmtMoney, safeDiv } from '@/utils/format'
import { activeEvents, eventSummary } from '@/engine/events'

const NAV_GROUPS: { key: string; label: string; page: PageKey }[] = [
  { key: 'home', label: '首页', page: 'dashboard' },
  { key: 'delivery', label: '投放', page: 'campaigns' },
  { key: 'data', label: '数据', page: 'reports' },
  { key: 'tools', label: '工具', page: 'merchants' },
  { key: 'finance', label: '财务', page: 'finance' },
]

const SUB_MENUS: Record<string, { label: string; page: PageKey; icon: LucideIcon }[]> = {
  home: [{ label: '工作台', page: 'dashboard', icon: LayoutDashboard }],
  delivery: [
    { label: '推广管理', page: 'campaigns', icon: Megaphone },
    { label: '创建推广计划', page: 'create', icon: PlusCircle },
  ],
  data: [
    { label: '数据报表', page: 'reports', icon: BarChart3 },
    { label: '优化中心', page: 'optimization', icon: Lightbulb },
  ],
  tools: [{ label: '商家库', page: 'merchants', icon: Building2 }],
  finance: [{ label: '财务中心', page: 'finance', icon: Wallet }],
}

function groupOf(page: PageKey): string {
  if (page === 'dashboard') return 'home'
  if (page === 'campaigns' || page === 'create' || page === 'detail') return 'delivery'
  if (page === 'reports' || page === 'optimization') return 'data'
  if (page === 'merchants') return 'tools'
  return 'finance'
}

export function TopBar() {
  const page = useUiStore((s) => s.page)
  const navigate = useUiStore((s) => s.navigate)
  const paused = useSimStore((s) => s.paused)
  const setPaused = useSimStore((s) => s.setPaused)
  const speed = useSimStore((s) => s.speed)
  const setSpeed = useSimStore((s) => s.setSpeed)
  const lastTick = useSimStore((s) => s.lastTick)
  const resetAll = useSimStore((s) => s.resetAll)
  const askConfirm = useUiStore((s) => s.askConfirm)
  const showToast = useUiStore((s) => s.showToast)
  const activeGroup = groupOf(page)

  return (
    <header className="h-[52px] bg-white border-b border-line flex items-center px-5 shrink-0 z-30">
      <div className="flex items-center gap-2.5 mr-9 select-none">
        <div className="w-7 h-7 rounded bg-brand-500 flex items-center justify-center text-white font-bold text-[14px]">推</div>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold text-ink-900 tracking-tight">巨量本地推</div>
          <div className="text-[10px] text-ink-400">投放模拟后台</div>
        </div>
      </div>

      <nav className="flex items-center gap-1 h-full">
        {NAV_GROUPS.map((g) => (
          <button
            key={g.key}
            onClick={() => navigate(g.page)}
            className={`h-full px-4 text-[13px] relative transition-colors ${activeGroup === g.key ? 'text-brand-500 font-medium' : 'text-ink-700 hover:text-brand-500'}`}
          >
            {g.label}
            {activeGroup === g.key && <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-brand-500 rounded-t" />}
          </button>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-4">
        <div className="flex items-center gap-1.5 text-[12px] text-ink-500">
          <Clock3 size={14} />
          <span className="num">{dateKey(lastTick)} {String(hourOf(lastTick)).padStart(2, '0')}:00</span>
          <span className="text-ink-400">· 模拟时间</span>
        </div>

        <button
          onClick={() => setPaused(!paused)}
          className={`flex items-center gap-1.5 h-8 px-3 rounded text-[12px] font-medium ${paused ? 'bg-brand-500 text-white hover:bg-brand-600' : 'bg-[#fff7e8] text-[#d46b08] hover:bg-[#ffebc8]'}`}
          title={paused ? '启动模拟引擎' : '暂停模拟引擎'}
        >
          {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
          {paused ? '开始投放' : '暂停投放'}
        </button>

        <div className="flex items-center rounded border border-line overflow-hidden">
          {[1, 2, 4].map((v) => (
            <button
              key={v}
              onClick={() => setSpeed(v)}
              className={`h-7 px-2.5 text-[11px] ${speed === v ? 'bg-brand-50 text-brand-500 font-semibold' : 'text-ink-500 hover:bg-[#f7f8fa]'}`}
            >
              {v}×
            </button>
          ))}
        </div>

        <button
          className="p-1.5 text-ink-400 hover:text-[#f53f3f] rounded"
          title="重置全部数据"
          onClick={() => askConfirm({
            title: '确认重置全部数据？',
            message: '此操作将清空所有广告计划、资金流水、报表与商家投放数据，账户恢复为 1 亿元初始资金。\n\n该操作不可撤销，请务必确认已备份需要保留的数据。',
            confirmText: '确认重置',
            danger: true,
            onConfirm: () => { resetAll(); navigate('dashboard'); showToast('数据已重置，账户恢复初始状态') },
          })}
        >
          <RotateCcw size={16} />
        </button>

        <div className="w-8 h-8 rounded-full bg-[#e8edf7] text-brand-600 flex items-center justify-center text-[12px] font-semibold">操</div>
      </div>
    </header>
  )
}

export function AccountStrip() {
  const account = useSimStore((s) => s.account)
  const reports = useSimStore((s) => s.dailyReports)
  const lastTick = useSimStore((s) => s.lastTick)
  const events = useSimStore((s) => s.events)
  const today = dateKey(lastTick)
  const report = reports.find((r) => r.date === today)
  const roi = safeDiv(account.totalTransactionAmount, account.totalAdSpend)
  const active = activeEvents(events, lastTick)

  const items = [
    { label: '可用余额', value: fmtMoney(account.balance, 2), cls: 'text-ink-900', sub: `初始 ${fmtCompact(account.initialCapital)}` },
    { label: '今日消耗', value: fmtMoney(report?.spend ?? 0, 2), cls: 'text-[#f53f3f]', sub: `累计 ${fmtCompact(account.totalAdSpend)}` },
    { label: '今日成交金额', value: fmtMoney(report?.transactionAmount ?? 0, 2), cls: 'text-[#00a870]', sub: `累计 ${fmtCompact(account.totalTransactionAmount)}` },
    { label: '综合 ROI', value: roi.toFixed(2), cls: roi >= 3.2 ? 'text-[#00a870]' : 'text-[#d46b08]', sub: `累计订单 ${account.totalOrders.toLocaleString('zh-CN')}` },
  ]

  return (
    <div className="h-[58px] bg-white border-b border-line flex items-stretch px-5 shrink-0">
      {items.map((it, i) => (
        <div key={it.label} className={`flex flex-col justify-center px-5 ${i === 0 ? 'pl-0' : 'border-l border-line'}`}>
          <span className="text-[11px] text-ink-500">{it.label}</span>
          <div className="flex items-baseline gap-2">
            <span className={`text-[17px] font-semibold num ${it.cls}`}>{it.value}</span>
            <span className="text-[10px] text-ink-400 num">{it.sub}</span>
          </div>
        </div>
      ))}
      <div className="ml-auto flex items-center gap-2 max-w-[420px]">
        {active.length > 0 ? (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#fff7e8] text-[#d46b08] text-[11px]">
            <Zap size={13} className="shrink-0" />
            <span className="truncate">{active[0].name} · {eventSummary(active[0])}</span>
          </div>
        ) : (
          <span className="text-[11px] text-ink-400">市场平稳 · 无重大事件</span>
        )}
      </div>
    </div>
  )
}

export function Sidebar() {
  const page = useUiStore((s) => s.page)
  const navigate = useUiStore((s) => s.navigate)
  const group = groupOf(page)
  const campaigns = useSimStore((s) => s.campaigns)
  const suggestions = useSimStore((s) => s.suggestions)
  const pending = suggestions.filter((s) => s.status === 'pending').length
  const activeCount = campaigns.filter((c) => c.status === 'active').length

  return (
    <aside className="w-[204px] bg-white border-r border-line shrink-0 flex flex-col">
      <div className="flex-1 py-3">
        <div className="px-4 pb-2 text-[11px] text-ink-400 tracking-wide">{NAV_GROUPS.find((g) => g.key === group)?.label}管理</div>
        {SUB_MENUS[group].map((m) => {
          const Icon = m.icon
          const selected = page === m.page || (m.page === 'campaigns' && page === 'detail')
          return (
            <button
              key={m.page}
              onClick={() => navigate(m.page)}
              className={`w-full h-9 flex items-center gap-2.5 px-4 text-[13px] transition-colors ${selected ? 'bg-brand-50 text-brand-500 font-medium border-r-2 border-brand-500' : 'text-ink-700 hover:bg-[#f7f8fa]'}`}
            >
              <Icon size={16} />
              <span className="flex-1 text-left">{m.label}</span>
              {m.page === 'campaigns' && activeCount > 0 && <span className="text-[11px] text-ink-400 num">{activeCount}</span>}
              {m.page === 'optimization' && pending > 0 && <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#f53f3f] text-white text-[10px] flex items-center justify-center">{pending}</span>}
            </button>
          )
        })}
      </div>

      <div className="border-t border-line p-3 text-[11px] text-ink-400 leading-5">
        <div className="flex items-center justify-between mb-1">
          <span>投放引擎</span>
          <span className="flex items-center gap-1 text-[#00a870]"><span className="w-1.5 h-1.5 rounded-full bg-[#00a870]" />正常</span>
        </div>
        <div>全部数据为本地模拟，不连接真实广告账户。</div>
      </div>
    </aside>
  )
}

export function Breadcrumb({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <div className="flex items-center gap-1 text-[12px] text-ink-400 mb-3">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={12} />}
          <button className={it.onClick ? 'hover:text-brand-500' : 'text-ink-700'} onClick={it.onClick}>{it.label}</button>
        </span>
      ))}
    </div>
  )
}
