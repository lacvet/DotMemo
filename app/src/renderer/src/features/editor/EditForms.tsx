/** 본문 위에 뜨는 작은 편집 창: 링크, 수식, 앱이 해석하지 않는 원문 */
import { Check, Link2Off } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { tr } from '../../../../shared/i18n'
import { formatShortcut } from '../../lib/shortcuts'
import { toastError } from '../../lib/toast'
import { IconButton, Input, Textarea } from '../../ui'
import { setLink } from './commands'
import { parseInline } from './engine/inline'
import { renderMath } from './render'
import type { Rich } from './rich'
import type { Popup } from './ui'
import { setAttrs } from './views'
import s from './editor.module.css'

function LinkForm({ p, rich, close }: { p: Extract<Popup, { type: 'link' }>; rich: Rich; close: () => void }): ReactElement {
  const [href, setHref] = useState(p.href)
  const done = (v: string): void => {
    setLink(rich.view, p.from, p.to, v)
    close()
  }
  return (
    <form className={s.linkForm} onSubmit={(e) => { e.preventDefault(); done(href) }}>
      <Input autoFocus value={href} onChange={(e) => setHref(e.target.value)} onFocus={(e) => e.target.select()} placeholder={tr('웹 주소, 메일 또는 파일 경로')} aria-label={tr('링크 주소')} />
      <IconButton icon={Check} label={tr('적용')} type="submit" />
      {p.href && <IconButton icon={Link2Off} label={tr('링크 해제')} onClick={() => done('')} />}
    </form>
  )
}
function MathForm({ pos, rich, close }: { pos: number; rich: Rich; close: () => void }): ReactElement {
  const node = rich.view.state.doc.nodeAt(pos)
  const block = node?.type.name === 'mathBlock'
  const [tex, setTex] = useState((node?.attrs['tex'] as string | undefined) ?? '')
  const view = useRef<HTMLDivElement>(null)
  const latest = useRef(tex)
  latest.current = tex
  const cancelled = useRef(false)
  useEffect(() => void (view.current && renderMath(view.current, tex, block).catch(toastError)), [tex, block])
  // 닫힐 때 적용한다
  useEffect(() => () => {
    if (cancelled.current || rich.view.isDestroyed) return
    const n = rich.view.state.doc.nodeAt(pos)
    if (n?.type.name !== 'math' && n?.type.name !== 'mathBlock') return
    const t = block ? latest.current.replace(/^\n+|\n+$/g, '') : latest.current.replace(/\s*\n\s*/g, ' ').trim()
    if (t === n.attrs['tex']) return
    if (!t && !block) rich.view.dispatch(rich.view.state.tr.delete(pos, pos + 1))
    else setAttrs(rich.view, pos, { tex: t, raw: null, ...(t.includes('\n') ? { oneline: false } : {}) })
  }, [pos, rich, block])
  return (
    <div className={s.mathForm}>
      <Textarea
        autoFocus
        rows={block ? 4 : 1}
        value={tex}
        onChange={(e) => setTex(e.target.value)}
        aria-label={tr('수식 (LaTeX)')}
        placeholder="\frac{a}{b}"
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') cancelled.current = true
          if (e.key === 'Enter' && (!block || e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            close()
          }
        }}
      />
      <div ref={view} className={s.mathView} />
      <small>{block ? tr('{formatShortcut} 적용 · Esc 취소', { formatShortcut: formatShortcut('Ctrl+Enter') }) : tr('Enter 적용 · Esc 취소')}</small>
    </div>
  )
}
/** 앱이 해석하지 않는 조각은 원문 그대로 고친다 */
function SourceForm({ pos, rich, close }: { pos: number; rich: Rich; close: () => void }): ReactElement {
  const [raw, setRaw] = useState((rich.view.state.doc.nodeAt(pos)?.attrs['raw'] as string | undefined) ?? '')
  return (
    <form
      className={s.linkForm}
      onSubmit={(e) => {
        e.preventDefault()
        const { state } = rich.view
        const n = state.doc.nodeAt(pos)
        if (n?.type.name === 'rawInline') rich.view.dispatch(raw ? state.tr.replaceWith(pos, pos + n.nodeSize, parseInline(raw.replace(/\n/g, ' '), { schema: state.schema })) : state.tr.delete(pos, pos + n.nodeSize))
        close()
      }}
    >
      <Input autoFocus value={raw} onChange={(e) => setRaw(e.target.value)} aria-label={tr('원문')} className={s.mono} />
      <IconButton icon={Check} label={tr('적용')} type="submit" />
    </form>
  )
}
export default function EditForm({ p, rich, close }: { p: Popup; rich: Rich; close: () => void }): ReactElement | null {
  if (p.type === 'link') return <LinkForm p={p} rich={rich} close={close} />
  if (p.type === 'math') return <MathForm pos={p.pos} rich={rich} close={close} />
  return p.type === 'source' ? <SourceForm pos={p.pos} rich={rich} close={close} /> : null
}
