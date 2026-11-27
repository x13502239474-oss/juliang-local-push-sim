import { create } from 'zustand'
import { makeRange, type RangeState } from '@/components/filters'
import { SIM_START, dateKey } from '@/utils/date'

export type PageKey =
  | 'dashboard' | 'campaigns' | 'create' | 'detail'
  | 'reports' | 'finance' | 'optimization' | 'merchants' | 'profile'

export interface Toast {
  id: number
  message: string
  type: 'success' | 'error' | 'info'
}

export interface ConfirmConfig {
  title: string
  message: string
  confirmText?: string
  danger?: boolean
  onConfirm: () => void
}

interface UiStore {
  page: PageKey
  detailId: string | null
  presetMerchantId: string | null
  sidebarCollapsed: boolean
  globalRange: RangeState
  helpOpen: boolean
  notifOpen: boolean
  readNotifIds: string[]
  setSidebarCollapsed: (v: boolean) => void
  setGlobalRange: (r: RangeState) => void
  setHelpOpen: (v: boolean) => void
  setNotifOpen: (v: boolean) => void
  markNotifsRead: (ids: string[]) => void
  setPresetMerchant: (id: string | null) => void
  navigate: (page: PageKey, detailId?: string) => void
  toasts: Toast[]
  showToast: (message: string, type?: Toast['type']) => void
  removeToast: (id: number) => void
  confirm: ConfirmConfig | null
  askConfirm: (config: ConfirmConfig) => void
  closeConfirm: () => void
}

let toastSeq = 0

export const useUiStore = create<UiStore>((set, get) => ({
  page: 'dashboard',
  detailId: null,
  presetMerchantId: null,
  sidebarCollapsed: false,
  globalRange: makeRange('today', dateKey(SIM_START)),
  helpOpen: false,
  notifOpen: false,
  readNotifIds: [],
  setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
  setGlobalRange: (r) => set({ globalRange: r }),
  setHelpOpen: (v) => set({ helpOpen: v }),
  setNotifOpen: (v) => set({ notifOpen: v }),
  markNotifsRead: (ids) => set((s) => ({ readNotifIds: Array.from(new Set([...s.readNotifIds, ...ids])) })),
  setPresetMerchant: (id) => set({ presetMerchantId: id }),
  navigate: (page, detailId) => {
    set({ page, detailId: detailId ?? null, notifOpen: false })
    window.scrollTo({ top: 0 })
  },
  toasts: [],
  showToast: (message, type = 'success') => {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }))
    window.setTimeout(() => get().removeToast(id), 3200)
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  confirm: null,
  askConfirm: (config) => set({ confirm: config }),
  closeConfirm: () => set({ confirm: null }),
}))
