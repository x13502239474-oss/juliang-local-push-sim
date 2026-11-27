import { useEffect, useRef } from 'react'
import { TopBar, AccountStrip, Sidebar } from '@/components/layout'
import { ConfirmLayer, ToastLayer } from '@/components/ui'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import { useIsMobile } from '@/hooks/useIsMobile'
import Dashboard from '@/pages/Dashboard'
import Campaigns from '@/pages/Campaigns'
import CreateCampaign from '@/pages/CreateCampaign'
import CampaignDetail from '@/pages/CampaignDetail'
import Reports from '@/pages/Reports'
import Finance from '@/pages/Finance'
import Optimization from '@/pages/Optimization'
import Merchants from '@/pages/Merchants'
import { MobileShell } from '@/mobile/MobileShell'
import MobileHome from '@/mobile/MobileHome'
import MobileCampaigns from '@/mobile/MobileCampaigns'
import MobileCreate from '@/mobile/MobileCreate'
import MobileCampaignDetail from '@/mobile/MobileCampaignDetail'
import MobileReports from '@/mobile/MobileReports'
import MobileFinance from '@/mobile/MobileFinance'
import MobileProfile from '@/mobile/MobileProfile'

export default function App() {
  const page = useUiStore((s) => s.page)
  const detailId = useUiStore((s) => s.detailId)
  const paused = useSimStore((s) => s.paused)
  const speed = useSimStore((s) => s.speed)
  const isMobile = useIsMobile()
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (paused) return
    const interval = window.setInterval(() => useSimStore.getState().tick(), 2000 / speed)
    return () => window.clearInterval(interval)
  }, [paused, speed])

  // 切页时重置内容区滚动位置（修复原 window.scrollTo 对 overflow-auto 无效的问题）
  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0
  }, [page, detailId])

  if (isMobile) {
    return (
      <>
        <MobileShell>
          {page === 'dashboard' && <MobileHome />}
          {page === 'campaigns' && <MobileCampaigns />}
          {page === 'create' && <MobileCreate />}
          {page === 'detail' && <MobileCampaignDetail />}
          {page === 'reports' && <MobileReports />}
          {page === 'finance' && <MobileFinance />}
          {page === 'profile' && <MobileProfile />}
          {page === 'optimization' && <Optimization />}
          {page === 'merchants' && <Merchants />}
        </MobileShell>
        <ConfirmLayer />
        <ToastLayer />
      </>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-canvas overflow-hidden">
      <TopBar />
      <AccountStrip />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main ref={mainRef} className="flex-1 overflow-auto p-4 min-w-0">
          {(page === 'dashboard' || page === 'profile') && <Dashboard />}
          {page === 'campaigns' && <Campaigns />}
          {page === 'create' && <CreateCampaign />}
          {page === 'detail' && <CampaignDetail />}
          {page === 'reports' && <Reports />}
          {page === 'finance' && <Finance />}
          {page === 'optimization' && <Optimization />}
          {page === 'merchants' && <Merchants />}
        </main>
      </div>
      <ConfirmLayer />
      <ToastLayer />
    </div>
  )
}
