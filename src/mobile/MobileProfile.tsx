import {
  Lightbulb, Building2, RotateCcw, ChevronRight, Gauge, Layers, FileText, Sparkles,
} from 'lucide-react'
import { useSimStore } from '@/store/useSimStore'
import { useUiStore } from '@/store/useUiStore'

export default function MobileProfile() {
  const {
    adAccounts, activeAccountId, setActiveAccount, speed, setSpeed, paused, setPaused,
    suggestions, savedDraft, resetAll, loadSamplePortfolio,
  } = useSimStore()
  const navigate = useUiStore((s) => s.navigate)
  const askConfirm = useUiStore((s) => s.askConfirm)
  const showToast = useUiStore((s) => s.showToast)

  const pendingSg = suggestions.filter((s) => s.status === 'pending').length

  return (
    <div className="space-y-3">
      {/* User Card */}
      <div className="bg-white rounded-2xl border border-line p-4 flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center text-[17px] font-bold">操</div>
        <div className="min-w-0">
          <div className="text-[15px] font-semibold text-ink-900">高级投放操盘手</div>
          <div className="text-[12px] text-ink-500 mt-0.5">巨量本地推认证代理商 · 本地模拟版</div>
        </div>
      </div>

      {/* Ad Account Switcher */}
      <div className="bg-white rounded-xl border border-line p-3.5">
        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-900 mb-2.5">
          <Layers size={15} className="text-brand-500" />广告账户切换
        </div>
        <div className="space-y-1.5">
          <button
            onClick={() => { setActiveAccount('all'); showToast('已切换至全部账户汇总', 'info') }}
            className={`w-full px-3 py-2.5 rounded-xl border text-left text-[13px] flex items-center justify-between ${activeAccountId === 'all' ? 'border-brand-500 bg-brand-50 text-brand-600 font-semibold' : 'border-line text-ink-700'}`}
          >
            <span>全部广告账户（汇总）</span>
            {activeAccountId === 'all' && <span className="text-[11px]">当前</span>}
          </button>
          {adAccounts.map((a) => (
            <button
              key={a.id}
              onClick={() => { setActiveAccount(a.id); showToast(`已切换至 ${a.name}`, 'info') }}
              className={`w-full px-3 py-2.5 rounded-xl border text-left text-[13px] flex items-center justify-between ${activeAccountId === a.id ? 'border-brand-500 bg-brand-50 text-brand-600 font-semibold' : 'border-line text-ink-700'}`}
            >
              <div className="min-w-0">
                <div className="truncate">{a.name}</div>
                <div className="text-[10px] text-ink-400 num">ID: {a.advertiserId}</div>
              </div>
              {activeAccountId === a.id && <span className="text-[11px] shrink-0">当前</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Simulation Engine Speed Control */}
      <div className="bg-white rounded-xl border border-line p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-900">
            <Gauge size={15} className="text-brand-500" />模拟引擎倍率
          </span>
          <button
            onClick={() => setPaused(!paused)}
            className={`text-[12px] font-medium px-2.5 py-1 rounded-full ${paused ? 'bg-[#f2f3f5] text-ink-600' : 'bg-[#e8ffea] text-[#00a870]'}`}
          >
            {paused ? '已暂停 · 点击启动' : '运行中 · 点击暂停'}
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 4, 8].map((v) => (
            <button
              key={v}
              onClick={() => { setSpeed(v); showToast(`模拟速度已切换为 ${v}×`, 'info') }}
              className={`h-9 rounded-xl border text-[13px] num ${speed === v ? 'border-brand-500 bg-brand-500 text-white font-semibold' : 'border-line text-ink-700'}`}
            >
              {v}×
            </button>
          ))}
        </div>
      </div>

      {/* Tool Shortcuts */}
      <div className="bg-white rounded-xl border border-line overflow-hidden divide-y divide-line">
        <button onClick={() => navigate('optimization')} className="w-full px-4 py-3.5 flex items-center justify-between active:bg-[#f7f8fa]">
          <span className="flex items-center gap-2.5 text-[14px] text-ink-900">
            <Lightbulb size={17} className="text-[#ff7d00]" />智能优化中心
          </span>
          <span className="flex items-center gap-1.5 text-[12px] text-ink-400">
            {pendingSg > 0 && <span className="px-1.5 py-0.5 rounded-full bg-[#f53f3f] text-white text-[10px] num">{pendingSg}</span>}
            <ChevronRight size={16} />
          </span>
        </button>
        <button onClick={() => navigate('merchants')} className="w-full px-4 py-3.5 flex items-center justify-between active:bg-[#f7f8fa]">
          <span className="flex items-center gap-2.5 text-[14px] text-ink-900">
            <Building2 size={17} className="text-brand-500" />商家与门店资源库
          </span>
          <ChevronRight size={16} className="text-ink-400" />
        </button>
        {Boolean(savedDraft) && (
          <button onClick={() => navigate('create')} className="w-full px-4 py-3.5 flex items-center justify-between active:bg-[#f7f8fa]">
            <span className="flex items-center gap-2.5 text-[14px] text-ink-900">
              <FileText size={17} className="text-[#00a870]" />继续编辑未完成草稿
            </span>
            <ChevronRight size={16} className="text-ink-400" />
          </button>
        )}
        <button
          onClick={() => { loadSamplePortfolio(); showToast('已加载 5 个差异化示例计划') }}
          className="w-full px-4 py-3.5 flex items-center justify-between active:bg-[#f7f8fa]"
        >
          <span className="flex items-center gap-2.5 text-[14px] text-ink-900">
            <Sparkles size={17} className="text-brand-500" />追加示例投放组合
          </span>
          <ChevronRight size={16} className="text-ink-400" />
        </button>
      </div>

      {/* Danger Reset */}
      <button
        onClick={() => askConfirm({
          title: '确认重置全部模拟数据？',
          message: '清空所有计划、流水与报表，恢复 1 亿元初始资金。此操作不可撤销。',
          danger: true, confirmText: '确认重置',
          onConfirm: () => { resetAll(); navigate('dashboard'); showToast('已重置为初始状态') },
        })}
        className="w-full h-11 rounded-xl bg-white border border-[#fda29b] text-[#f53f3f] text-[14px] font-medium flex items-center justify-center gap-1.5 active:bg-[#fff1f0]"
      >
        <RotateCcw size={15} />重置全部模拟数据
      </button>
    </div>
  )
}
