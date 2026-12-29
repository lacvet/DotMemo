import { create } from 'zustand'

export interface ToastItem {
  id: number
  kind: 'info' | 'success' | 'error'
  message: string
  action?: { label: string; run: () => void }
}
interface ToastState {
  items: ToastItem[]
  push(t: Omit<ToastItem, 'id'>, ms?: number): void
  dismiss(id: number): void
}
let seq = 0
export const useToasts = create<ToastState>()((set, get) => ({
  items: [],
  push(t, ms = t.kind === 'error' ? 8000 : 4000) {
    const id = ++seq
    set((s) => ({ items: [...s.items.slice(-3), { ...t, id }] }))
    if (ms > 0) setTimeout(() => get().dismiss(id), ms)
  },
  dismiss(id) { set((s) => ({ items: s.items.filter((x) => x.id !== id) })) }
}))
export const toast = (message: string, action?: ToastItem['action']): void => useToasts.getState().push({ kind: 'success', message, action }, action ? 8000 : undefined)
/** 오래 걸릴 수 있는 일의 기다림 표시. after 안에 끝나면 보이지 않는다. 돌려주는 함수를 부르면 지운다 */
export function waiting(message: string, after = 200): () => void {
  let id = 0
  const timer = setTimeout(() => {
    useToasts.getState().push({ kind: 'info', message }, 0)
    id = useToasts.getState().items.at(-1)!.id
  }, after)
  return () => {
    clearTimeout(timer)
    if (id) useToasts.getState().dismiss(id)
  }
}
export const toastError = (e: unknown): void => {
  console.error(e)
  useToasts.getState().push({ kind: 'error', message: e instanceof Error ? e.message : String(e) })
}
