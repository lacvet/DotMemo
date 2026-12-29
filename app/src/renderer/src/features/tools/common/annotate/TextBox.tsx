/** 그림 위에서 바로 쓰는 글. 저장할 그림과 같은 자리에 같은 크기로 보인다 */
import { type ReactElement, useEffect, useRef } from 'react'
import { onInk } from './model'
import type { Writing } from './useEditor'
import s from './annotate.module.css'
import { tr } from '../../../../../../shared/i18n'

export interface TextBoxProps {
  writing: Writing
  ink: string
  font: number
  mono: boolean
  scale: number
  onText(v: string): void
  onDone(): void
}
export function TextBox({ writing, ink, font, mono, scale, onText, onDone }: TextBoxProps): ReactElement {
  const el = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    // 키보드로 열었으면 바로 이어서 칠 수 있어야 한다. 그림을 눌러 열었으면 누른 일이 끝날 때 초점을 잃으므로 다시 옮긴다
    el.current?.focus()
    const t = setTimeout(() => el.current?.focus())
    return () => clearTimeout(t)
  }, [])
  const lines = writing.text.split('\n')
  return (
    <textarea
      ref={el} className={s.text} aria-label={tr('그림에 넣을 글')} value={writing.text} spellCheck={false}
      rows={lines.length} cols={Math.max(6, ...lines.map((l) => [...l].length * 2 + 1))}
      style={{
        left: writing.x * scale, top: writing.y * scale, color: ink, fontSize: font, fontFamily: mono ? 'var(--font-mono)' : undefined,
        WebkitTextStroke: `${font / 5}px ${onInk(ink) === '#ffffff' ? '#ffffff' : '#111113'}`
      }}
      onChange={(e) => onText(e.target.value)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        onDone()
      }}
      onPointerDown={(e) => e.stopPropagation()}
    />
  )
}
