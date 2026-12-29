/** 끝 카드. 끝내자마자 뜬다. 긴 녹화를 마무리하는 동안에도 먼저 볼 수 있다 */
import { CircleDot, FolderOpen, Lock, Maximize2, Minimize2, Paperclip, Save, Scissors, Trash2 } from 'lucide-react'
import { type CSSProperties, type ReactElement, useEffect, useRef, useState } from 'react'
import type { AttachTo } from '../../../../../shared/tools/place'
import type { RecordState } from '../../../../../shared/tools/record'
import { api } from '../../../lib/api'
import { dayTime, fileSize } from '../../../lib/format'
import { toastError } from '../../../lib/toast'
import { Button, IconButton } from '../../../ui'
import { PlaceForm, TaskForm } from '../common/AttachForms'
import { dock, useKeys } from '../common/Dock'
import { FixWith } from '../common/FixWith'
import { openFilmAs } from '../common/modes'
import { After, type Done } from './After'
import { clock, tallest } from './geometry'
import { again, closeBar } from './Notice'
import { Player, type PlayerHandle } from './Player'
import s from './record.module.css'
import type { Session, Take, View } from './session'
import { Trimmer } from './Trimmer'
import { tr } from '../../../../../shared/i18n'

/** 이보다 오래 걸리면 기다리지 않고 쓸 수 있게 한다 */
const SLOW = 1500

export function DoneCard({ state, view, session, locked }: { state: RecordState; view: View; session: Session; locked: boolean }): ReactElement {
  const [cut, setCut] = useState<Take | null>(null)
  const [asking, setAsking] = useState<'task' | 'entry' | 'trim' | null>(null)
  const [busy, setBusy] = useState(false)
  const [big, setBig] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const player = useRef<PlayerHandle>(null)
  const take = cut ?? view.take
  /** 두 번 눌러 두 번 붙는 일을 막는다 */
  const once = async (f: () => Promise<unknown>): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      await f()
    } catch (e) {
      toastError(e)
    } finally {
      setBusy(false)
    }
  }
  const attach = (to: AttachTo): void => void once(async () => {
    const made = await api.record.attach(take!.clip.name, to)
    // 본문에 넣었으면 앱의 창이 앞으로 와서 결과가 보인다
    if (to.type === 'here') return closeBar()
    setAsking(null)
    setDone({ made, task: to.type === 'task' })
  })
  /** ask: 자리와 이름을 묻는다 */
  const save = (ask: boolean): void => void once(async () => {
    const { name } = take!.clip
    const saved = await (ask ? api.record.saveAs(name) : api.record.save(name))
    if (saved) setDone({ saved, name })
  })
  const edit = (expert: boolean): void => void once(async () => {
    openFilmAs(expert)
    await api.record.edit(take!.clip.name)
    closeBar()
  })
  const toss = (): void => void once(async () => {
    await api.record.toss(take!.clip.name)
    closeBar()
  })
  const play = (): void => player.current?.toggle()
  useKeys({
    Escape: () => (asking ? setAsking(null) : take ? closeBar() : false),
    // 처음 초점을 받는 단추에서는 바로 보기다. Tab으로 옮겨 간 단추에서는 그 단추를 누른다
    Space: (e) => (asking || done || locked || (e.target as Element).matches('button:not([data-first])') ? false : play())
  })

  if (done) return <After done={done} back={() => setDone(null)} />
  if (asking === 'trim' && take) {
    return (
      <section className={`${dock.card} ${s.done}`} aria-label={tr('앞뒤 자르기')}>
        <Trimmer take={take} session={session} onCancel={() => setAsking(null)} onDone={(t) => { setCut(t); setAsking(null) }} />
      </section>
    )
  }
  const url = take?.clip.url ?? view.early
  return (
    <section
      className={`${dock.card} ${s.done}`} aria-label={tr('녹화를 마쳤습니다')} data-big={big || undefined}
      style={{ '--tall': `${tallest(screen.availHeight)}px` } as CSSProperties}
    >
      <div className={s.top}>
        {url && !locked
          ? (
            <Player
              key={cut ? 'cut' : 'take'} ref={player} src={url} label={tr('찍은 영상')} long={take?.duration} marks={take?.marks} bar={big}
              onPlay={() => setBig(true)}
            />
          )
          : <div className={s.blank}>{locked && <Lock size={24} aria-hidden />}</div>}
        <div className={s.about}>
          <h2>{title(view, !!cut, state.shown?.at)}</h2>
          {take
            ? <p className={s.meta}>{about(take)}</p>
            : <Finishing view={view} session={session} />}
          {view.why && <p role="alert">{view.why}</p>}
          {take?.hurt && <p role="alert">{tr('가운데가 상해 그 앞까지만 재생됩니다. 뒤쪽은 지우지 않고 파일에 남겨 두었습니다.')}</p>}
          <p className={s.dim}>{locked ? tr('앱이 잠겨 있습니다. 잠금을 풀면 붙이거나 저장할 수 있습니다.') : tr('닫아도 \'도구 → 녹화한 파일\'에 남아 있습니다.')}</p>
          {url && !locked && <IconButton icon={big ? Minimize2 : Maximize2} size="sm" label={big ? tr('작게 보기') : tr('크게 보기')} onClick={() => setBig(!big)} />}
        </div>
      </div>
      {!locked && asking && (
        <div className={s.ask}>
          {asking === 'task'
            ? <TaskForm busy={busy} onDone={(text) => attach({ type: 'task', text })} onCancel={() => setAsking(null)} />
            : <PlaceForm find={api.record.places} onDone={(id) => attach({ type: 'entry', id })} onCancel={() => setAsking(null)} />}
        </div>
      )}
      {!locked && !asking && (
        <Actions
          key={String(!!take)} state={state} off={busy || !take} attach={attach} save={save} edit={edit} toss={toss} ask={setAsking}
          reveal={() => void api.record.reveal(take!.clip.name).catch(toastError)} />
      )}
      {locked && <div className={`${s.row} ${s.foot}`}><Button variant="primary" disabled={!take} onClick={closeBar}>{tr('닫기')}</Button></div>}
    </section>
  )
}
const about = (t: Take): string =>
  [clock(t.duration), fileSize(t.clip.bytes), `${t.width} × ${t.height}`, t.marks.length && tr('표시 {n}개', { n: t.marks.length })].filter(Boolean).join(' · ')
/** at: 앞서 찍은 것을 다시 열었으면 그때 */
const title = (view: View, cut: boolean, at?: string): string =>
  cut ? tr('앞뒤를 잘랐습니다') : at ? tr('{dayTime}에 찍은 녹화', { dayTime: dayTime(at) }) : view.rescued ? (view.take ? tr('지난번에 끝내지 못한 녹화를 살렸습니다') : tr('지난번에 끝내지 못한 녹화를 살리는 중입니다')) : tr('녹화를 마쳤습니다')

/** 마무리가 오래 걸리면 진행과, 기다리지 않는 길을 보인다 */
function Finishing({ view, session }: { view: View; session: Session }): ReactElement {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW)
    return () => clearTimeout(t)
  }, [])
  const percent = Math.round(view.progress * 100)
  return (
    <>
      <div className={s.progress} role="progressbar" aria-label={tr('영상을 마무리하는 중')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span style={{ scale: `${view.progress} 1` }} />
      </div>
      <p className={s.meta}>{tr('마무리하는 중 {percent}%', { percent })}</p>
      {slow && <Button size="sm" variant="ghost" onClick={session.hurry}>{tr('기다리지 않고 그대로 쓰기')}</Button>}
    </>
  )
}

function Actions({ state, off, attach, save, edit, toss, ask, reveal }: {
  state: RecordState; off: boolean
  attach: (to: AttachTo) => void; save: (ask: boolean) => void; edit: (expert: boolean) => void; toss: () => void; ask: (x: 'task' | 'entry' | 'trim') => void; reveal: () => void
}): ReactElement {
  const first = useRef<HTMLButtonElement>(null)
  const [editable, setEditable] = useState(false)
  useEffect(() => {
    first.current?.setAttribute('data-first', '')
    first.current?.focus()
    void api.record.canEdit().then(setEditable, () => {})
  }, [])
  const { into } = state
  const file = !into && state.first === 'file'
  const note = into
    ? (
      <Button key="note" ref={first} variant="primary" icon={Paperclip} disabled={off} title={into.title || tr('제목 없음')} onClick={() => attach({ type: 'here' })}>{tr('쓰던 자리에 넣기')}</Button>
    )
    : (
      <Button
        key="note" ref={file ? null : first} variant={file ? 'default' : 'primary'} icon={Paperclip} disabled={off}
        onClick={() => attach({ type: 'journal' })}
      >{tr('오늘 일지에 붙이기')}</Button>
    )
  const keep = <Button key="file" ref={file ? first : null} variant={file ? 'primary' : 'default'} icon={Save} disabled={off} onClick={() => save(false)}>{tr('파일로 저장')}</Button>
  return (
    <footer className={s.foot}>
      <div className={s.row}>
        {file ? [keep, note] : [note, keep]}
        {editable && (
          <FixWith
            off={off}
            simple={{ title: tr('동영상 편집을 간단 모드로 엽니다. 자르고, 가리고, 자막을 넣습니다'), run: () => edit(false) }}
            expert={{ title: tr('동영상 편집을 전문가 모드로 엽니다. 여러 줄과 장면 전환, 효과, 소리를 다룹니다'), run: () => edit(true) }}
          />
        )}
      </div>
      <div className={s.row}>
        <Button size="sm" variant="ghost" icon={Scissors} disabled={off} title={tr('앞뒤만 잘라 냅니다')} onClick={() => ask('trim')}>{tr('다듬기')}</Button>
        <Button size="sm" variant="ghost" icon={CircleDot} disabled={off} onClick={() => again(state.from)}>{tr('새로 찍기')}</Button>
      </div>
      <div className={s.row}>
        <Button size="sm" variant="ghost" disabled={off} onClick={() => ask('entry')}>{tr('다른 기록에 붙이기')}</Button>
        <Button size="sm" variant="ghost" disabled={off} onClick={() => ask('task')}>{tr('할 일로 만들기')}</Button>
        <Button size="sm" variant="ghost" disabled={off} onClick={() => save(true)}>{tr('다른 이름으로 저장')}</Button>
        <span className={s.space} />
        <IconButton icon={FolderOpen} label={tr('폴더에서 보기')} disabled={off} onClick={reveal} />
        <IconButton icon={Trash2} label={tr('휴지통으로 보내기')} disabled={off} onClick={toss} />
        <Button size="sm" variant="ghost" onClick={closeBar} disabled={off}>{tr('닫기')}</Button>
      </div>
    </footer>
  )
}
