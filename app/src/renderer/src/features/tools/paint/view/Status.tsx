/** 아래 줄: 도구의 안내, 그림의 크기, 확대 */
import { Check, Maximize, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { ReactElement } from 'react'
import { IconButton } from '../../../../ui'
import { Slider } from '../../../../ui/tool'
import { fitNow, paint, usePaint } from '../store'
import { toolOf } from '../tools'
import s from './status.module.css'
import { fromSlider, toSlider } from './viewport'
import { forKeys } from './words'
import { zoomStep, zoomTo } from './zoom'
import { tr } from '../../../../../../shared/i18n'
import { trRich } from '../../../../lib/rich'

export function Status(): ReactElement {
  const { say, tool, doc, view, busy, task, files, kept } = usePaint()
  // 하는 일이 손을 받는 동안에는 도구의 안내가 맞지 않는다
  const hint = doc && !task?.hands ? forKeys(tr(toolOf(tool).hint)) : ''
  const safe = !!doc && kept.has(doc.file) && files.some((f) => f.id === doc.file && f.changed)
  return (
    <footer className={s.bar}>
      {busy && <IconButton size="sm" icon={X} label={tr('그만두기')} onClick={() => void paint.send.desk.abort()} />}
      <span className={s.say} role="status">{busy ? `${busy.label} ${Math.round(busy.done * 100)}%` : (say ?? hint)}</span>
      {doc?.sel && <span className={s.extra}>{trRich('고른 곳 <b>{w} × {h}</b>', { w: doc.sel.box.w, h: doc.sel.box.h, b: (x) => <b>{x}</b> })}</span>}
      {doc && (
        <>
          <b>{doc.w} × {doc.h}</b>
          {safe && <span className={s.safe} title={tr('앱이 꺼져도 이어서 할 수 있습니다. 아직 저장한 것은 아닙니다.')}><Check size={13} aria-hidden />{tr('편집 중인 상태를 저장해 두었습니다')}</span>}
          <span className={s.zoom}>
            <IconButton size="sm" icon={ZoomOut} label={tr('작게@@화면')} shortcut="Ctrl+-" onClick={() => zoomStep(false)} />
            <Slider
              className={s.slide} label={tr('확대')} min={0} max={1000} step={5} value={toSlider(view.z)} text={(n) => `${Math.round(fromSlider(n) * 100)}%`}
              onChange={(n) => zoomTo(fromSlider(n))} onDone={(n) => zoomTo(fromSlider(n))}
            />
            <IconButton size="sm" icon={ZoomIn} label={tr('크게@@화면')} shortcut="Ctrl++" onClick={() => zoomStep(true)} />
            <button type="button" title={tr('실제 크기로')} onClick={() => zoomTo(1)}>{Math.round(view.z * 100)}%</button>
            <IconButton size="sm" icon={Maximize} label={tr('그림 전체 보기')} shortcut="Ctrl+0" onClick={fitNow} />
          </span>
        </>
      )}
    </footer>
  )
}
