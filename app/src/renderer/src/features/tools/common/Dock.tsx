/** 떠 있는 막대의 단추와 글쇠 */
import type { LucideIcon } from 'lucide-react'
import { type ReactElement, type Ref, useEffect, useRef } from 'react'
import s from './dock.module.css'

interface ItemProps {
  icon: LucideIcon
  label: string
  /** 단추에 적는 글쇠 */
  hint?: string
  /** pick: 여럿 가운데 하나 · toggle: 켜고 끄기 · go: 시작과 끝 · done: 마치기 */
  kind?: 'pick' | 'toggle' | 'go' | 'done'
  on?: boolean
  /** 쓸 수 없으면 흐리게 보인다. 누르면 까닭을 알릴 수 있게 막지는 않는다 */
  dim?: boolean
  ref?: Ref<HTMLButtonElement>
  onPress: () => void
}
export function Item({ icon: Icon, label, hint, kind, on, dim, ref, onPress }: ItemProps): ReactElement {
  return (
    <button
      ref={ref} type="button" className={`${s.item} no-drag`} data-kind={kind} aria-pressed={kind === 'go' || kind === 'done' ? undefined : on} aria-disabled={dim || undefined}
      aria-keyshortcuts={hint} onClick={onPress}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden />
      <span>{label}</span>
      {hint && <kbd aria-hidden>{hint}</kbd>}
    </button>
  )
}
/** 막대 창의 글쇠. 이름은 'KeyR'처럼 자판의 자리라 한글 상태에서도 듣는다. false를 돌려주면 다른 곳이 쓴다 */
export function useKeys(keys: Record<string, (e: KeyboardEvent) => unknown>): void {
  const last = useRef(keys)
  last.current = keys
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if (e.isComposing || e.defaultPrevented || e.ctrlKey || e.metaKey) return
      const at = e.target as Element
      if (e.key !== 'Escape' && at.matches('input, textarea, [role="slider"]')) return
      const run = last.current[e.code.replace('Numpad', 'Digit')] ?? last.current[e.key]
      // 누르고 있으면 되풀이해 들어온다. 화살표만 받는다
      if (!run || (e.repeat && !e.key.startsWith('Arrow'))) return
      if (run(e) !== false) e.preventDefault()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
}
/** 창의 크기를 내용에 맞춘다. fit은 도구마다 자기 이름으로 부른다 */
export function useFit(fit: (width: number, height: number) => Promise<void>): Ref<HTMLDivElement> {
  const last = useRef(fit)
  last.current = fit
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => {
      const { inlineSize: w, blockSize: h } = e!.borderBoxSize[0]!
      if (w && h) void last.current(Math.ceil(w), Math.ceil(h)).catch(() => {})
    })
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  return box
}
export { s as dock }
