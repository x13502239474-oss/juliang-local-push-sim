import { useEffect } from 'react'
import { TopBar, AccountStrip, Sidebar } from '@/components/layout'
import { ConfirmLayer, ToastLayer } from '@/components/ui'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'
import Dashboard from '@/pages/Dashboard'
import Campaigns from '@/pages/Campaigns'
import CreateCampaign from '@/pages/CreateCampaign'
import CampaignDetail from '@/pages/CampaignDetail'
import Reports from '@/pages/Reports'
import Finance from '@/pages/Finance'
import Optimization from '@/pages/Optimization'
import Merchants from '@/pages/Merchants'

export default function App() {
  const page = useUiStore((s) => s.page)
  const paused = useSimStore((s) => s.paused)
  const speed = useSimStore((s) => s.speed)

  useEffect(() => {
    if (paused) return
    const interval = window.setInterval(() => useSimStore.getState().tick(), 2000 / speed)
    return () => window.clearInterval(interval)
  }, [paused, speed])

  return (
    <div className="h-screen flex flex-col bg-canvas overflow-hidden">
      <TopBar />
      <AccountStrip />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 overflow-auto p-4">
          {page === 'dashboard' && <Dashboard />}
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
