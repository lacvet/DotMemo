/** 그림 위에서 쓰는 글. 주석 창의 글 상자를 그대로 쓴다 */
import { type ReactElement, useEffect, useRef } from 'react'
import { fontOf } from '../../common/annotate/model'
import { TextBox } from '../../common/annotate/TextBox'
import { usePaint } from '../store'
import { finishWriting } from '../tools/notes'
import s from './stage.module.css'

export function WritingBox(): ReactElement | null {
  const w = usePaint((x) => x.writing)
  const { z, x, y } = usePaint((v) => v.view)
  const box = useRef<HTMLDivElement>(null)
  const open = !!w
  // 쓰던 글을 다시 열면 끝에서 이어 쓴다
  useEffect(() => {
    const el = open && box.current?.querySelector('textarea')
    if (el) el.setSelectionRange(el.value.length, el.value.length)
  }, [open])
  if (!w) return null
  return (
    <div ref={box} className={s.writing} data-float style={{ translate: `${x}px ${y}px` }}>
      <TextBox
        writing={{ id: w.id ?? -1, x: w.x, y: w.y, text: w.text }} ink={w.ink} font={fontOf(w.size, w.unit) * z} mono={!!w.mono} scale={z}
        onText={(text) => usePaint.setState({ writing: { ...w, text } })} onDone={finishWriting}
      />
    </div>
  )
}
