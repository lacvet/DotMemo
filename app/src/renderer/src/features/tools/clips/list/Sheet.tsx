/** 창을 새로 열지 않고 카드 안의 아래에서 올라오는 칸. Esc와 바깥은 이 칸만 닫고, 닫으면 있던 자리로 돌아간다 */
import { X } from 'lucide-react'
import { type ReactElement, type ReactNode, useEffect, useRef } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { IconButton } from '../../../../ui'
import s from './list.module.css'

interface Props { title: string; onClose: () => void; back: () => HTMLElement | null; children: ReactNode; footer: ReactNode; tall?: boolean }
export function Sheet({ title, onClose, back, children, footer, tall }: Props): ReactElement {
  const box = useRef<HTMLElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 열 때 한 번 초점을 옮기고 닫을 때 돌려준다
  useEffect(() => {
    // data-first가 있는 곳에 초점을 둔다. 지우는 칸에서는 취소다
    const first = box.current?.querySelector<HTMLElement>('[data-first]')
    first?.focus()
    if (first?.hasAttribute('data-select')) (first as HTMLInputElement).select()
    return () => back()?.focus()
  }, [])
  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 칸 바깥이다. 글쇠로는 Esc로 닫는다 */}
      <div className={s.scrim} onPointerDown={onClose} />
      <section
        ref={box} className={s.sheet} role="dialog" aria-label={title} data-ask data-tall={tall || undefined}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || e.nativeEvent.isComposing) return
          e.preventDefault()
          e.stopPropagation()
          onClose()
        }}
      >
        <header>
          <h2>{title}</h2>
          <IconButton icon={X} label={tr('닫기')} size="sm" onClick={onClose} />
        </header>
        <div className={s.sheetBody}>{children}</div>
        <footer>{footer}</footer>
      </section>
    </>
  )
}
