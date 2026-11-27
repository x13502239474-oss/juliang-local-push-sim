import React from 'react'
import { AlertTriangle, CheckCircle2, Info, X, Inbox } from 'lucide-react'
import type { CampaignStatus } from '@/types'
import { useUiStore } from '@/store/useUiStore'

export function Panel({
  title, extra, children, className = '', bodyClass = '',
}: {
  title?: React.ReactNode
  extra?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClass?: string
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || extra) && (
        <header className="flex items-center justify-between min-h-[44px] px-4 py-2 border-b border-line gap-2 flex-wrap">
          <h2 className="text-[14px] font-semibold text-ink-900">{title}</h2>
          <div className="flex items-center gap-2 flex-wrap">{extra}</div>
        </header>
      )}
      <div className={`p-4 ${bodyClass}`}>{children}</div>
    </section>
  )
}

export function Modal({
  open, title, onClose, children, footer, width = 560,
}: {
  open: boolean
  title: React.ReactNode
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
  width?: number
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4" onMouseDown={onClose}>
      <div
        className="bg-white rounded-lg shadow-pop w-full max-h-[88vh] flex flex-col"
        style={{ maxWidth: width }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between h-12 px-5 border-b border-line shrink-0">
          <h3 className="text-[15px] font-semibold text-ink-900 truncate pr-2">{title}</h3>
          <button className="p-1 text-ink-400 hover:text-ink-700 rounded" onClick={onClose} aria-label="关闭"><X size={17} /></button>
        </header>
        <div className="flex-1 overflow-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex justify-end gap-2 px-5 py-3 border-t border-line shrink-0">{footer}</footer>}
      </div>
    </div>
  )
}

export function BottomSheet({
  open, title, onClose, children, footer,
}: {
  open: boolean
  title: React.ReactNode
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onMouseDown={onClose}>
      <div
        className="bg-white rounded-t-2xl shadow-pop w-full max-h-[86vh] flex flex-col pb-safe"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2 pb-1">
          <span className="w-9 h-1 rounded-full bg-[#dcdfe6]" />
        </div>
        <header className="flex items-center justify-between px-4 py-2.5 border-b border-line shrink-0">
          <h3 className="text-[15px] font-semibold text-ink-900">{title}</h3>
          <button className="p-1.5 text-ink-400 active:bg-[#f2f3f5] rounded-full" onClick={onClose} aria-label="关闭"><X size={18} /></button>
        </header>
        <div className="flex-1 overflow-auto px-4 py-3.5">{children}</div>
        {footer && <footer className="flex gap-2.5 px-4 py-3 border-t border-line shrink-0 bg-white">{footer}</footer>}
      </div>
    </div>
  )
}

export function ConfirmLayer() {
  const confirm = useUiStore((s) => s.confirm)
  const close = useUiStore((s) => s.closeConfirm)
  if (!confirm) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4" onMouseDown={close}>
      <div className="bg-white rounded-xl sm:rounded-lg shadow-pop w-full max-w-[420px]" onMouseDown={(e) => e.stopPropagation()}>
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${confirm.danger ? 'bg-[#fff1f0] text-[#f53f3f]' : 'bg-brand-50 text-brand-500'}`}>
              <AlertTriangle size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-ink-900">{confirm.title}</h3>
              <p className="text-[13px] text-ink-500 mt-2 leading-6 whitespace-pre-line">{confirm.message}</p>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 px-5 pb-4">
          <button className="btn-default min-h-[36px]" onClick={close}>取消</button>
          <button
            className={`min-h-[36px] ${confirm.danger ? 'btn bg-[#f53f3f] text-white hover:bg-[#e02c2c]' : 'btn-primary'}`}
            onClick={() => { confirm.onConfirm(); close() }}
          >
            {confirm.confirmText ?? '确认'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function ToastLayer() {
  const toasts = useUiStore((s) => s.toasts)
  return (
    <div className="fixed top-4 md:top-20 left-4 right-4 md:left-auto md:right-5 z-[70] flex flex-col items-center md:items-end gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex items-center gap-2 w-full md:w-auto md:min-w-[260px] max-w-[420px] px-3.5 py-2.5 bg-white border border-line rounded-lg md:rounded shadow-pop text-[13px] text-ink-700">
          {t.type === 'success' && <CheckCircle2 size={16} className="text-[#00b42a] shrink-0" />}
          {t.type === 'error' && <AlertTriangle size={16} className="text-[#f53f3f] shrink-0" />}
          {t.type === 'info' && <Info size={16} className="text-brand-500 shrink-0" />}
          <span className="leading-5">{t.message}</span>
        </div>
      ))}
    </div>
  )
}

const STATUS_MAP: Record<CampaignStatus, { text: string; cls: string }> = {
  active: { text: '投放中', cls: 'bg-[#e8ffea] text-[#00a870]' },
  paused: { text: '已暂停', cls: 'bg-[#f2f3f5] text-ink-500' },
  completed: { text: '已结束', cls: 'bg-[#eef4ff] text-brand-500' },
  not_started: { text: '未开始', cls: 'bg-[#f0f5ff] text-[#2f54eb]' },
  reviewing: { text: '审核中', cls: 'bg-[#fff7e8] text-[#d46b08]' },
  rejected: { text: '审核未通过', cls: 'bg-[#fff1f0] text-[#f53f3f]' },
  budget_exhausted: { text: '预算不足', cls: 'bg-[#fff2e8] text-[#fa541c]' },
  deleted: { text: '已删除', cls: 'bg-[#fff1f0] text-[#f53f3f]' },
}

export function StatusTag({ status }: { status: CampaignStatus }) {
  const s = STATUS_MAP[status] ?? STATUS_MAP.paused
  return (
    <span className={`tag ${s.cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5 shrink-0" />{s.text}
    </span>
  )
}

export function EmptyState({ text = '暂无数据', sub }: { text?: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center text-ink-400">
      <Inbox size={32} strokeWidth={1.4} />
      <p className="mt-3 text-[13px] text-ink-500">{text}</p>
      {sub && <p className="mt-1 text-[12px] text-ink-400">{sub}</p>}
    </div>
  )
}

export function Segmented<T extends string | number>({
  value, options, onChange, size = 'md',
}: {
  value: T
  options: { label: string; value: T }[]
  onChange: (v: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div className="inline-flex bg-[#f2f3f5] rounded p-0.5 max-w-full overflow-x-auto no-scrollbar">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={`${size === 'sm' ? 'px-2.5 h-6 text-[12px]' : 'px-3 h-7 text-[13px]'} whitespace-nowrap rounded transition-colors ${value === o.value ? 'bg-white text-brand-500 font-medium shadow-sm' : 'text-ink-500 hover:text-ink-700'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, required, hint, children }: {
  label: string
  required?: boolean
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="label">
        {required && <span className="text-[#f53f3f] mr-0.5">*</span>}{label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-ink-400 leading-4">{hint}</p>}
    </div>
  )
}

export function CheckBox({ checked, label, onChange, disabled }: {
  checked: boolean
  label: React.ReactNode
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className={`inline-flex items-center gap-1.5 text-[13px] ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="w-3.5 h-3.5 accent-brand-500"
      />
      {label}
    </label>
  )
}

export function RadioCards<T extends string>({
  value, options, onChange, columns = 3,
}: {
  value: T
  options: { value: T; label: string; desc?: string }[]
  onChange: (v: T) => void
  columns?: number
}) {
  return (
    <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`relative text-left px-3.5 py-3 rounded border transition-all ${value === o.value ? 'border-brand-500 bg-brand-50/60' : 'border-line bg-white hover:border-[#c9cdd4]'}`}
        >
          <div className="text-[13px] font-medium text-ink-900">{o.label}</div>
          {o.desc && <div className="mt-1 text-[11px] text-ink-500 leading-4">{o.desc}</div>}
          {value === o.value && <span className="absolute top-0 right-0 w-0 h-0 border-t-[18px] border-l-[18px] border-t-brand-500 border-l-transparent" />}
        </button>
      ))}
    </div>
  )
}
