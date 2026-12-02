import { create } from 'zustand'

export type ToastTone = 'success' | 'info' | 'warning'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface Toast {
  id: number
  tone: ToastTone
  title: string
  detail?: string
  action?: ToastAction
  /** Milliseconds on screen; Infinity keeps it until dismissed. */
  duration: number
}

interface ToastState {
  toasts: Toast[]
  push: (toast: Omit<Toast, 'id' | 'duration'> & { duration?: number }) => number
  dismiss: (id: number) => void
}

let nextId = 1

/** Short confirmations ("Progress exported") and app notices ("New version available"). */
export const useToasts = create<ToastState>()((set) => ({
  toasts: [],
  push: (toast) => {
    const id = nextId++
    set((s) => ({ toasts: [...s.toasts.slice(-2), { duration: 5000, ...toast, id }] }))
    return id
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/** Show a toast from anywhere (event handlers, the service worker hook). */
export const toast = (t: Parameters<ToastState['push']>[0]) => useToasts.getState().push(t)
