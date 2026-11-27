import React, { useRef, useState } from 'react'
import {
  Home, Megaphone, BarChart3, Wallet, User, Play, Pause, Bell,
  RefreshCw, ChevronLeft, AlertTriangle,
} from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore, type PageKey } from '@/store/useUiStore'
import { dateKey, hourOf } from '@/utils/date'
import { detectAnomalies } from '@/engine/anomalies'
import { BottomSheet } from '@/components/ui'

const TABS: { key: PageKey; label: string; icon: typeof Home }[] = [
  { key: 'dashboard', label: '首页', icon: Home },
  { key: 'campaigns', label: '投放', icon: Megaphone },
  { key: 'reports', label: '数据', icon: BarChart3 },
  { key: 'finance', label: '资金', icon: Wallet },
  { key: 'profile', label: '我的', icon: User },
]

const PAGE_TITLES: Record<PageKey, string> = {
  dashboard: '巨量本地推',
  campaigns: '推广计划',
  create: '新建计划',
  detail: '计划详情',
  reports: '数据分析',
  finance: '账户资金',
  optimization: '优化中心',
  merchants: '商家与门店',
  profile: '我的工作台',
}

export function MobileShell({ children }: { children: React.ReactNode }) {
  const page = useUiStore((s) => s.page)
  const navigate = useUiStore((s) => s.navigate)
  const showToast = useUiStore((s) => s.showToast)

  const state = useSimStore()
  const { paused, setPaused, lastTick, speed, tick } = state
  const [notifSheet, setNotifSheet] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const mainRef = useRef<HTMLDivElement>(null)
  const touchStartY = useRef(0)

  const anomalies = detectAnomalies(state)
  const isSubPage = page === 'create' || page === 'detail' || page === 'optimization' || page === 'merchants'

  const handleBack = () => {
    if (page === 'detail' || page === 'create') navigate('campaigns')
    else navigate('profile')
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    if (mainRef.current && mainRef.current.scrollTop === 0) {
      touchStartY.current = e.touches[0].clientY
    } else {
      touchStartY.current = 0
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartY.current) return
    const dy = e.changedTouches[0].clientY - touchStartY.current
    if (dy > 75 && !refreshing) {
      setRefreshing(true)
      if (!paused) tick()
      window.setTimeout(() => {
        setRefreshing(false)
        showToast('数据已同步至最新模拟小时', 'info')
      }, 400)
    }
    touchStartY.current = 0
  }

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#f5f6f7] overflow-hidden">
      {/* Compact Native-style Top Header */}
      <header className="bg-white border-b border-line px-3.5 pt-safe shrink-0 z-30">
        <div className="h-[50px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isSubPage ? (
              <button
                onClick={handleBack}
                className="w-8 h-8 -ml-1.5 rounded-full flex items-center justify-center text-ink-700 active:bg-[#f2f3f5]"
                aria-label="返回"
              >
                <ChevronLeft size={20} />
              </button>
            ) : (
              <div className="w-7 h-7 rounded-lg bg-brand-500 flex items-center justify-center text-white font-bold text-[13px] shrink-0">推</div>
            )}
            <div className="min-w-0">
              <div className="text-[15px] font-semibold text-ink-900 truncate leading-tight">{PAGE_TITLES[page]}</div>
              {!isSubPage && (
                <div className="text-[10px] text-ink-400 num leading-tight mt-0.5">
                  {dateKey(lastTick).slice(5)} {String(hourOf(lastTick)).padStart(2, '0')}:00 · {paused ? '已暂停' : `${speed}×投放中`}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setPaused(!paused)}
              className={`h-8 px-2.5 rounded-full text-[12px] font-medium flex items-center gap-1 active:scale-95 transition-transform ${paused ? 'bg-brand-500 text-white' : 'bg-[#fff7e8] text-[#d46b08] border border-[#ffe4b8]'}`}
            >
              {paused ? <Play size={12} fill="currentColor" /> : <Pause size={12} fill="currentColor" />}
              <span>{paused ? '开始' : '暂停'}</span>
            </button>
            <button
              onClick={() => setNotifSheet(true)}
              className="relative w-8 h-8 rounded-full flex items-center justify-center text-ink-600 active:bg-[#f2f3f5]"
              aria-label="异常提醒"
            >
              <Bell size={18} />
              {anomalies.length > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#f53f3f] text-white text-[9px] flex items-center justify-center num">
                  {anomalies.length > 9 ? '9+' : anomalies.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Body with Pull-to-refresh */}
      <main
        ref={mainRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 overflow-y-auto overscroll-y-contain"
      >
        {refreshing && (
          <div className="flex items-center justify-center gap-1.5 py-2 text-[11px] text-brand-500 bg-brand-50/70">
            <RefreshCw size={12} className="animate-spin" />正在刷新最新数据...
          </div>
        )}
        <div className="px-3.5 py-3 pb-6">{children}</div>
      </main>

      {/* Bottom Fixed 5-Tab Bar with iPhone Safe Area */}
      {page !== 'create' && (
        <nav className="bg-white border-t border-line shrink-0 pb-safe z-30">
          <div className="grid grid-cols-5 h-[56px]">
            {TABS.map((t) => {
              const Icon = t.icon
              const active =
                page === t.key ||
                (t.key === 'campaigns' && page === 'detail') ||
                (t.key === 'profile' && (page === 'optimization' || page === 'merchants'))
              return (
                <button
                  key={t.key}
                  onClick={() => navigate(t.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 active:bg-[#f7f8fa] transition-colors ${active ? 'text-brand-500' : 'text-ink-400'}`}
                >
                  <Icon size={20} strokeWidth={active ? 2.2 : 1.7} />
                  <span className={`text-[10px] ${active ? 'font-semibold' : ''}`}>{t.label}</span>
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {/* Mobile Notification Bottom Sheet */}
      <BottomSheet open={notifSheet} title={`投放异常提醒 (${anomalies.length})`} onClose={() => setNotifSheet(false)}>
        {anomalies.length ? (
          <div className="space-y-2.5">
            {anomalies.map((a) => (
              <div
                key={a.id}
                onClick={() => { setNotifSheet(false); if (a.campaignId) navigate('detail', a.campaignId); else navigate('finance') }}
                className="p-3 rounded-xl border border-line bg-[#fafbfc] active:bg-[#f2f3f5]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-900">
                    <AlertTriangle size={14} className={a.severity === 'high' ? 'text-[#f53f3f]' : 'text-[#ff7d00]'} />
                    {a.title}
                  </span>
                  {a.metricLabel && <span className="tag bg-[#fff1f0] text-[#f53f3f] num">{a.metricLabel}</span>}
                </div>
                {a.campaignName && <div className="text-[12px] text-brand-500 mt-1">{a.campaignName}</div>}
                <p className="text-[12px] text-ink-500 mt-1 leading-5">{a.detail}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-10 text-center text-[13px] text-ink-400">当前账户暂无异常提醒</div>
        )}
      </BottomSheet>
    </div>
  )
}
