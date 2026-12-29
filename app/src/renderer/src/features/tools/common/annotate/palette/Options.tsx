/** 그림 위의 막대. 지금 고른 도구가 쓰는 것(색, 굵기, 글꼴)만 보인다 */
import { Frame, Layers as LayersIcon, Redo2, Scan, Undo2, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, IconButton, Popover, Switch } from '../../../../../ui'
import { KINDS } from '../kinds'
import { PADS } from '../look'
import { hasLook, INKS, type Look, SIZES, type Size } from '../model'
import type { Editor } from '../useEditor'
import { ITEMS, KIND_ICON } from './table'
import s from './palette.module.css'
import { tr } from '../../../../../../../shared/i18n'

export interface OptionsProps {
  ed: Editor
  zoom: number
  scale: number
  layers: boolean
  noUndo?: boolean
  noLook?: boolean
  onZoom(by: 1 | -1 | 0): void
  onLayers(): void
}
export function Options({ ed, zoom, scale, layers, noUndo, noLook, onZoom, onLayers }: OptionsProps): ReactElement {
  const { kind, chosen, tool } = ed
  const spec = kind && KINDS[kind]
  const now = kind && { ink: chosen[0]?.ink ?? ed.brushes[kind].ink, size: chosen[0]?.size ?? ed.brushes[kind].size }
  const item = ITEMS.find((x) => x.id === tool)!
  const Icon = kind ? KIND_ICON[kind] : item.icon
  return (
    <div className={s.options} role="toolbar" aria-label={tr('색과 굵기')}>
      <span className={s.now}><Icon size={16} aria-hidden />{chosen.length > 1 ? tr('{n}개 고름', { n: chosen.length }) : tr(spec?.label ?? item.label)}</span>
      {spec?.inked && now && <Inks value={now.ink} onPick={(ink) => ed.brush({ ink })} />}
      {spec?.sized && now && (
        <fieldset className={s.row} aria-label={kind === 'text' ? tr('글자 크기') : tr('굵기')}>
          {SIZES.map((x) => (
            <button
              key={x.value} type="button" className={s.size} aria-pressed={now.size === x.value} aria-label={tr(x.label)} title={tr(x.label)}
              onClick={() => ed.brush({ size: x.value })}
            >
              {kind === 'text' || kind === 'number' ? <b style={{ fontSize: 12 + x.value * 3 }}>{tr('가')}</b> : <i style={{ height: 2 + x.value * 2 }} />}
            </button>
          ))}
        </fieldset>
      )}
      {kind === 'text' && (
        <fieldset className={s.row} aria-label={tr('글꼴')}>
          {([[false, tr('기본')], [true, tr('고정폭')]] as const).map(([mono, label]) => (
            <button key={label} type="button" className={s.font} data-mono={mono} aria-pressed={!!(chosen[0]?.mono ?? ed.mono) === mono} onClick={() => ed.setMono(mono)}>
              {label}
            </button>
          ))}
        </fieldset>
      )}
      {tool === 'crop' && ed.doc.crop && <Button size="sm" variant="ghost" icon={X} onClick={() => ed.crop(null)}>{tr('자르기 풀기')}</Button>}
      <div className={s.end}>
        {!noLook && <LookMenu look={ed.doc.look} onChange={ed.look} />}
        <span className={s.row}>
          <IconButton icon={ZoomOut} label={tr('작게@@화면')} shortcut="Ctrl+-" disabled={zoom <= 1} onClick={() => onZoom(-1)} />
          <button
            type="button" className={s.percent} title={tr('화면에 맞추기 (Ctrl+0)')} aria-label={tr('배율 {n}퍼센트. 화면에 맞추기', { n: Math.round(scale * 100) })}
            onClick={() => onZoom(0)}
          >
            {zoom === 1 && <Scan size={12} aria-hidden />}{Math.round(scale * 100)}%
          </button>
          <IconButton icon={ZoomIn} label={tr('크게@@화면')} shortcut="Ctrl+=" disabled={zoom >= 8} onClick={() => onZoom(1)} />
        </span>
        {!noUndo && (
          <span className={s.row}>
            <IconButton icon={Undo2} label={tr('실행 취소')} shortcut="Ctrl+Z" disabled={!ed.canUndo} onClick={ed.undo} />
            <IconButton icon={Redo2} label={tr('다시 실행')} shortcut="Ctrl+Shift+Z" disabled={!ed.canRedo} onClick={ed.redo} />
          </span>
        )}
        <IconButton icon={LayersIcon} label={tr('레이어 목록')} active={layers} onClick={onLayers} />
      </div>
    </div>
  )
}
function Inks({ value, onPick, label = tr('색') }: { value: string | null; onPick(ink: string): void; label?: string }): ReactElement {
  return (
    <fieldset className={s.row} aria-label={label}>
      {INKS.map((c) => (
        <button
          key={c.value} type="button" className={s.ink} style={{ background: c.value }} aria-pressed={value === c.value} aria-label={tr(c.label)} title={tr(c.label)}
          onClick={() => onPick(c.value)}
        />
      ))}
    </fieldset>
  )
}

/** 그림 둘레의 꾸밈 */
function LookMenu({ look, onChange }: { look: Look; onChange(k: Partial<Look>): void }): ReactElement {
  return (
    <Popover align="end" width={272} trigger={<IconButton icon={Frame} label={tr('테두리와 여백')} active={hasLook(look)} />}>
      <div className={s.look}>
        <div className={s.line}>
          <span>{tr('테두리')}</span>
          <Switch label={tr('테두리')} checked={look.border !== null} onChange={(on) => onChange({ border: on ? '#8b8d98' : null })} />
        </div>
        {look.border !== null && <Inks label={tr('테두리 색')} value={look.border} onPick={(border) => onChange({ border })} />}
        <div className={s.line}><span>{tr('그림자')}</span><Switch label={tr('그림자')} checked={look.shadow} onChange={(shadow) => onChange({ shadow })} /></div>
        <div className={s.line}>
          <span>{tr('여백')}</span>
          <fieldset className={s.row} aria-label={tr('여백')}>
            {([null, 0, 1, 2] as const).map((pad) => (
              <button key={String(pad)} type="button" className={s.font} aria-pressed={look.pad === pad} onClick={() => onChange({ pad: pad as Size | null })}>
                {pad === null ? tr('없음') : tr(PADS[pad])}
              </button>
            ))}
          </fieldset>
        </div>
        {(look.pad !== null || look.shadow) && <Inks label={tr('배경색')} value={look.back} onPick={(back) => onChange({ back })} />}
      </div>
    </Popover>
  )
}
