/** 자막의 판. 차례로 읽으며 그 자리에서 고친다 */
import { FileDown, FileUp, Plus, Search, X } from 'lucide-react'
import { memo, type ReactElement, useEffect, useMemo, useRef } from 'react'
import { Button, IconButton, Segmented } from '../../../../ui'
import { tip } from '../commands'
import { change, findWords, type Hit } from '../project/edits'
import { isBlank } from '../project/fresh'
import { type Caption, isLive, longOf } from '../project/model'
import { clock, spoken } from '../project/time'
import { insert } from '../state/acts'
import { openCaptions, saveCaptions } from '../state/captions'
import { closeFind, openFind, useCues } from '../state/cues'
import { draft, edit, select, settle } from '../state/edit'
import { pause, seek } from '../state/screen'
import { useHead, useProject, useVideo } from '../state/store'
import { CaptionMoves, CaptionTiles, useCaption } from '../view/Styles'
import { WordTiles } from '../view/WordStyle'
import s from './expert.module.css'
import { Find, Marks } from './Find'
import { useHere } from './sample'
import { named, tr, trLater } from '../../../../../../shared/i18n'
import { trRich } from '../../../../lib/rich'
import { useLang } from '../../../../lib/lang'

const TABS = [{ value: 'text', label: trLater('글') }, { value: 'look', label: trLater('모양@@글') }] as const
export function CuePanel(): ReactElement {
  const { tab, finding } = useCues()
  const some = useProject().tracks.some((t) => t.kind === 'caption' && t.clips.length > 0)
  return (
    <>
      <div className={s.tabs}>
        <Segmented label={tr('자막 판')} value={tab} options={named(TABS)} onChange={(to) => useCues.setState({ tab: to })} />
        {tab === 'text' && finding
          ? <IconButton size="sm" icon={X} label={tr('찾기 닫기')} shortcut="Esc" active onClick={closeFind} />
          : some && <IconButton size="sm" icon={Search} {...tip('find')} onClick={openFind} />}
      </div>
      {tab === 'text' ? <Lines /> : <Looks />}
    </>
  )
}
/** 모든 자막의 모양. 고른 자막이 따로 정한 모양이면 그것만 바꾼다 */
function Looks(): ReactElement {
  const c = useCaption()
  const shots = useHere(true)
  return (
    <>
      <p className={s.whose}>{c?.style ? trRich('고른\u00a0<s>자막 하나</s>에 적용됩니다', { s: (x) => <span>{x}</span> }) : trRich('<s>모든 자막</s>에 적용됩니다', { s: (x) => <span>{x}</span> })}</p>
      <CaptionTiles c={c} shots={shots} />
      <section className={s.part} aria-label={tr('말하는 낱말')}>
        <h4>{tr('말하는 낱말')}{c?.style && <small>{tr('모든 자막에 적용됩니다')}</small>}</h4>
        <WordTiles c={c} shots={shots} />
      </section>
      <CaptionMoves c={c} shots={shots} />
      <p className={s.tip}>{tr('자막을 고르면 글씨체, 크기, 색, 자리를 오른쪽 판에서 고치고, 그 자막만 다르게 할 수 있습니다.')}</p>
    </>
  )
}
function Lines(): ReactElement {
  const p = useProject()
  const sel = useVideo((x) => x.sel)
  const cues = p.tracks.filter((t) => t.kind === 'caption').flatMap((t) => t.clips as Caption[])
  const now = useHead((x) => cues.find((c) => isLive(c, x.t))?.id)
  const { finding, words, at } = useCues()
  const hits = useMemo(() => (finding ? findWords(p, words) : []), [p, finding, words])
  const mine = useMemo(() => Map.groupBy(hits, (h) => h.id), [hits])
  const here = hits[Math.min(at, hits.length - 1)]
  const list = useRef<HTMLOListElement>(null)
  // 틀고 있으면 지금 나오는 자막이 보이게 굴린다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 나오는 자막(now)이 바뀔 때마다 본다
  useEffect(() => {
    if (!useVideo.getState().playing) return
    list.current?.querySelector('[data-now="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [now])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 지금 보는 곳이 바뀔 때마다 본다
  useEffect(() => { list.current?.querySelector('[data-here]')?.scrollIntoView({ block: 'nearest' }) }, [here?.id, here?.at])
  return (
    <>
      {finding && <Find all={hits} />}
      <div className={s.does}>
        <Button size="sm" icon={Plus} disabled={!longOf(p)} onClick={() => insert('caption')}>{tr('재생 자리에')}</Button>
        <Button size="sm" icon={FileUp} title={tr('SRT나 VTT 파일을 가져옵니다')} onClick={() => void openCaptions()}>{tr('가져오기')}</Button>
        {cues.length > 0 && <Button size="sm" variant="ghost" icon={FileDown} title={tr('자막만 SRT 파일로 저장합니다')} onClick={() => void saveCaptions('srt')}>{tr('저장')}</Button>}
      </div>
      {cues.length
        ? <ol ref={list} className={s.cues}>{cues.map((c) => <Cue key={c.id} c={c} on={c.id === sel} now={c.id === now} hits={mine.get(c.id)} here={here?.id === c.id ? here.at : null} />)}</ol>
        : <p className={s.tip}>{tr('자막이 없습니다. 재생 자리에 쓰거나, 자막 파일(SRT, VTT)을 가져오세요.')}</p>}
    </>
  )
}
interface CueProps { c: Caption; on: boolean; now: boolean; hits: readonly Hit[] | undefined; here: number | null }
const Cue = memo(function Cue({ c, on, now, hits, here }: CueProps): ReactElement {
  useLang()
  const focus = (e: React.FocusEvent<HTMLTextAreaElement>): void => {
    pause()
    select(c.id)
    if (!isLive(c, useHead.getState().t)) seek(c.at)
    if (isBlank('caption', c.text)) e.currentTarget.select()
  }
  return (
    <li className={s.cue} data-on={on} data-now={now} data-here={here !== null || undefined}>
      <small>{clock(c.at)} · {spoken(c.long)}</small>
      <div>
        {hits && <Marks text={c.text} hits={hits} now={here} />}
        <textarea
          rows={1} aria-label={tr('{clock} 자막', { clock: clock(c.at) })} value={c.text} maxLength={2000} onFocus={focus}
          onChange={(e) => { const text = e.target.value; draft((p) => change(p, c.id, { text })) }}
          onBlur={() => {
            settle(tr('자막 고치기'))
            // 다 지운 자막은 남기지 않는다. 되돌리면 돌아온다
            if (!c.text.trim()) edit(tr('빈 자막 지우기'), (p) => ({ ...p, tracks: p.tracks.map((t) => (t.clips.includes(c) ? { ...t, clips: t.clips.filter((x) => x !== c) } : t)) }))
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') e.currentTarget.blur()
            // Enter로 다음 자막으로 간다. 줄은 Shift+Enter로 바꾼다
            if (e.key !== 'Enter' || e.shiftKey) return
            e.preventDefault()
            const next = e.currentTarget.closest('li')?.nextElementSibling?.querySelector('textarea')
            if (next) next.focus()
            else e.currentTarget.blur()
          }}
        />
      </div>
    </li>
  )
})
