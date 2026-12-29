/** 조정과 효과의 판. 값을 끌면 그림에 바로 보이고, 적용을 눌러야 바뀐다 */
import { Columns2, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react'
import { type ReactElement, useEffect } from 'react'
import { Button, IconButton } from '../../../../ui'
import { SliderRow } from '../../../../ui/tool'
import { firstOf } from '../kernels'
import { endsOf } from '../kernels/levels'
import { layerNow, usePaint } from '../store'
import { cancelTask, runTask } from '../tasks/task'
import { CurveEditor } from './CurveEditor'
import s from './effect.module.css'
import { toggleSplit, tune, useFx } from './fx'
import { Histogram } from './Histogram'
import { SidePanel } from './SidePanel'
import { Split } from './Split'
import { shownName } from '../marks-file'
import { tr } from '../../../../../../shared/i18n'

export function EffectPanel(): ReactElement | null {
  const { kernel, setting, cut, histogram, working } = useFx()
  const name = usePaint(() => layerNow()?.name)
  const sel = usePaint((x) => !!x.doc?.sel)
  const ink = usePaint((x) => x.ink)
  useEffect(() => { if (kernel?.inked && useFx.getState().setting.ink !== ink) tune({ ink }) }, [kernel, ink])
  if (!kernel) return null
  const first = firstOf(kernel)
  const set = (n: Record<string, number>): void => tune({ n: { ...setting.n, ...n } })
  const ends = kernel.shows === 'levels' && histogram.length ? endsOf(histogram) : null
  return (
    <>
      {cut !== null && <Split at={cut} />}
      <SidePanel
        id={kernel.id} title={tr(kernel.name)} icon={kernel.kind === 'adjust' ? SlidersHorizontal : Sparkles} first='[role="slider"], circle'
        actions={(
          <>
            <IconButton size="sm" icon={RotateCcw} label={tr('처음 값으로')} onClick={() => tune({ n: first.n, curve: first.curve })} />
            <IconButton size="sm" icon={Columns2} label={tr('앞뒤 견주기')} active={cut !== null} aria-pressed={cut !== null} onClick={toggleSplit} />
          </>
        )}
        foot={(
          <>
            <Button onClick={cancelTask}>{tr('취소')}</Button>
            <Button variant="primary" disabled={working} onClick={() => void runTask()}>{working ? tr('적용하는 중') : tr('적용')}</Button>
          </>
        )}
      >
        {kernel.shows === 'curve' && <CurveEditor histogram={histogram} points={setting.curve} onChange={(curve) => tune({ curve })} />}
        {kernel.shows === 'levels' && <Histogram values={histogram} />}
        <div className={s.params}>
          {kernel.params.map((p) => {
            const put = (v: number): void => set({ [p.key]: v })
            return (
              <SliderRow
                key={p.key} label={tr(p.label)} min={p.min} max={p.max} value={setting.n[p.key]!} reset={first.n[p.key]!} {...(p.min < 0 && { origin: 0 })}
                {...(p.unit && { unit: p.unit })} onChange={put} onDone={put}
              />
            )
          })}
        </div>
        {ends && <Button size="sm" onClick={() => set({ ...ends, middle: 100 })}>{tr('가장 어둡고 밝은 곳에 맞추기')}</Button>}
        {kernel.note && <p>{tr(kernel.note)}</p>}
        <p>{sel ? tr('고른 곳에만 적용합니다.') : tr('‘{name}’ 레이어에 적용합니다.', { name: shownName(name ?? '') })}</p>
      </SidePanel>
    </>
  )
}
