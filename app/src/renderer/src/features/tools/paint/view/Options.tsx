/** 고른 도구의 옵션. tools/options.ts의 표를 읽어 만든다 */
import type { ReactElement, ReactNode } from 'react'
import { Segmented } from '../../../../ui'
import { SliderRow } from '../../../../ui/tool'
import { setOptions, usePaint } from '../store'
import { toolOf } from '../tools'
import { FIRST_OPTIONS, OPTIONS, type OptionDef, type Options as Values } from '../tools/options'
import { MarkOptions } from './MarkOptions'
import s from './options.module.css'
import { named, tr } from '../../../../../../shared/i18n'

function Control({ def, opts }: { def: OptionDef; opts: Values }): ReactElement {
  if (def.type === 'range') {
    const set = (v: number): void => setOptions({ [def.key]: v })
    return (
      <SliderRow
        className={s.slide} label={tr(def.label)} value={opts[def.key]} min={def.min} max={def.max} unit={def.unit} reset={FIRST_OPTIONS[def.key]}
        onChange={set} onDone={set}
      />
    )
  }
  const options = def.options.map((o) => ({ value: String(o.value), label: o.label }))
  return (
    <Segmented
      label={tr(def.label)} value={String(opts[def.key])} options={named(options)}
      onChange={(v) => setOptions({ [def.key]: def.options.find((o) => String(o.value) === v)!.value })}
    />
  )
}
export function OptionBar({ children }: { children?: ReactNode }): ReactElement {
  const tool = usePaint((x) => toolOf(x.tool))
  const opts = usePaint((x) => x.opts)
  return (
    <div className={s.bar} role="toolbar" aria-label={tr('도구의 옵션')}>
      <div key={tool.id} className={s.now}><i><tool.icon size={16} /></i>{tr(tool.label)}</div>
      {tool.options.map((id) => <Control key={id} def={OPTIONS[id]} opts={opts} />)}
      {tool.id === 'move' && <MarkOptions />}
      <div className={s.end}>{children}</div>
    </div>
  )
}
