/** 찍은 뒤에 뜨는 작은 창. 그림은 이 창의 메모리에만 있고, 붙이거나 저장할 때 처음 파일이 된다 */
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { lazy, type ReactElement, type Ref, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { Finish } from '../../../../../shared/tools/alone'
import type { PanelView, ShotText, Slot } from '../../../../../shared/tools/capture'
import type { AttachTo, Place } from '../../../../../shared/tools/place'
import { api } from '../../../lib/api'
import { toast, toastError } from '../../../lib/toast'
import { confirm, IconButton } from '../../../ui'
import type { AnnotatorHandle, Work } from '../common/annotate'
import { type Pixels, toBytes, toCanvas } from '../common/picture'
import { Actions, type Act } from './Actions'
import { Done, type Finished } from './Done'
import { grabWindow } from './adapter'
import { stampCursor } from './cursor'
import { darkness, toPixels } from '../common/raw'
import { Denied, Notice } from './Notice'
import s from './panel.module.css'
import type { Session } from './scroll'
import { TextFound } from './TextFound'
import { tr, trLater } from '../../../../../shared/i18n'

const Marking = lazy(() => import('../common/annotate').then(({ Annotator, blank }) => ({
  default: function Marking({ ref, held: { work, picture, job } }: { ref: Ref<AnnotatorHandle>; held: Held }): ReactElement {
    // 여는 동안 같은 자료를 주어야 달던 것이 유지된다
    const [first] = useState(() => work ?? { source: picture, bytes: null, doc: blank(picture.width) })
    return <Annotator ref={ref} work={first} tool={job === 'cover' && !work ? 'cover' : undefined} />
  }
})))
const Rolling = lazy(() => import('./scroll').then((m) => ({ default: m.Rolling })))
const BLOCKED = trLater('찍은 곳이 온통 검습니다. 캡처를 막아 둔 프로그램이거나 보안 프로그램이 화면을 가린 것입니다. 이런 화면은 찍지 않습니다.')

interface Held extends Slot {
  /** 보이고 내보낼 그림. 주석이 있으면 합친 것이다 */
  picture: HTMLCanvasElement
  /** 단 주석을 다시 고칠 자료. 가린 뒤에는 여기에도 가리기 전의 그림이 없다 */
  work: Work | null
  /** 붙이기 전에 살펴볼 것 */
  notes: readonly string[]
}
type View = Exclude<PanelView, { type: 'scroll' | 'finish' | 'leave' }> | { type: 'rolling'; session: Session | null } | { type: 'done'; done: Finished }
  /** 그림에서 읽은 글. once: 글자만 얻으려고 찍었다 */
  | { type: 'text'; id: number; got: ShotText | null; once: boolean }
const PARTLY = trLater('검은 곳이 많습니다. 캡처를 막은 화면이 섞였을 수 있으니 확인하세요.')

export function Panel(): ReactElement {
  const [shots, setShots] = useState<Held[]>([])
  /** 지금 있는 것. 저장하는 동안 새로 찍은 것이 들어오므로 누른 때의 shots로 세지 않는다 */
  const now = useRef(shots)
  const change = useCallback((make: (all: Held[]) => Held[]): void => {
    now.current = make(now.current)
    setShots(now.current)
  }, [])
  const [at, setAt] = useState(0)
  const [view, setView] = useState<View>({ type: 'shots' })
  const [annotating, setAnnotating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [canEdit, setCanEdit] = useState(false)
  const board = useRef<AnnotatorHandle>(null)
  const shot = shots[Math.min(at, shots.length - 1)]

  /** 달던 주석을 그림에 합치고 작은 창으로 돌아간다 */
  const settle = useCallback((): void => {
    if (board.current?.changed() && shot) {
      const { canvas: picture, rest: work } = board.current.draw()
      change((all) => all.map((x) => (x.id === shot.id ? { ...x, picture, work } : x)))
    }
    setAnnotating(false)
    void api.capture.resize(false).catch(toastError)
  }, [shot, change])
  /** 글자를 읽어 복사하고, 읽은 글을 보인다. 기다리는 동안 다른 것을 보였으면 그대로 둔다 */
  const readText = useCallback(async ({ id, picture }: Pick<Held, 'id' | 'picture'>, once: boolean): Promise<void> => {
    const mine: View = { type: 'text', id, got: null, once }
    setView(mine)
    const got = await toBytes(picture, 'image/png').then((bytes) => api.capture.text(id, bytes)).catch((e: unknown) => { toastError(e); return null })
    // 잠겨서 그만두었으면 그림으로 돌아간다. 다시 누를 수 있다
    setView((v) => (v !== mine ? v : got ? { ...mine, got } : { type: 'shots' }))
  }, [])
  const add = useCallback((got: Held): void => {
    setAt(now.current.length)
    change((all) => [...all, got])
    setView({ type: 'shots' })
    // '간단'이나 '이름 가리고 캡처'로 켰으면 한 번 더 누르지 않게 주석을 바로 연다
    if (got.job === 'text') void readText(got, true)
    else if (got.job) void api.capture.resize(true).then(() => setAnnotating(true)).catch(toastError)
  }, [change, readText])
  /** 캡처를 막은 화면이면 버리고 까닭을 알린다 */
  const accept = useCallback(({ id, into, first, job }: Slot, pixels: Pixels): void => {
    const dark = darkness(pixels)
    if (dark === 'blocked') {
      void api.capture.drop(id).catch(toastError)
      setView({ type: 'error', message: tr(BLOCKED) })
    } else add({ id, into, first, job, picture: toCanvas(pixels), work: null, notes: dark === 'partly' ? [tr(PARTLY)] : [] })
  }, [add])
  /** 덮는 창에서 고른 창을 읽는다. 닫혔거나 최소화했으면 까닭을 보인다 */
  const grab = async (id: string): Promise<void> => {
    let shot: number | null = null
    try {
      const next = await api.capture.aim(id)
      shot = next.id
      accept(next, await grabWindow(next.cursor))
    } catch (e) {
      if (shot !== null) await api.capture.drop(shot)
      setView({ type: 'error', message: e instanceof Error ? e.message : String(e) })
    }
  }
  /** 고른 자리를 내리는 동안 읽어 한 장으로 잇는다 */
  const roller = useRef<Session | null>(null)
  const roll = async (): Promise<void> => {
    setView({ type: 'rolling', session: null })
    let shot: number | null = null
    try {
      const { Session, notesOf } = await import('./scroll')
      const next = await api.capture.roll()
      shot = next.id
      const session = new Session(next)
      roller.current = session
      setView({ type: 'rolling', session })
      try {
        await session.read()
        // 다 읽었으면 테두리부터 지운다. 앱이 잠겨 끝난 것이면 이미 지웠고 부르지 못한다
        await api.capture.rolled().catch(() => {})
        const { canceled, seen } = session
        if (seen?.stop === 'black' && !seen.height) throw new Error(tr(BLOCKED))
        if (canceled || !seen) {
          await api.capture.drop(shot)
          return leave.current()
        }
        setView({ type: 'rolling', session: null })
        const picture = await session.make()
        add({ id: shot, into: next.into, first: next.first, job: next.job, picture, work: null, notes: notesOf(session.seen!) })
      } finally {
        roller.current = null
        session.close()
      }
    } catch (e) {
      await api.capture.rolled().catch(() => {})
      if (shot !== null) await api.capture.drop(shot).catch(() => {})
      setView({ type: 'error', message: e instanceof Error ? e.message : String(e) })
    }
  }
  const receive = useRef<() => Promise<void>>(async () => {})
  const leaveAll = useRef<() => Promise<void>>(async () => {})
  receive.current = async () => {
    const got = await api.capture.inbox()
    setCanEdit(got.canEdit)
    if (got.view.type === 'finish') return roller.current?.finish()
    if (got.view.type === 'leave') return leaveAll.current()
    if (annotating) settle()
    if (got.view.type === 'scroll') return roll()
    setView(got.view)
    for (const x of got.shots) {
      const pixels = toPixels(x, x.clear)
      if (x.cursor) stampCursor(pixels, x.cursor)
      accept(x, pixels)
    }
    if (got.view.type === 'window') await grab(got.view.id)
  }
  useEffect(() => {
    const read = (): void => void receive.current().catch(toastError)
    read()
    const off = [
      api.on('tool:changed', read),
      // 잠긴 동안 숨어 있던 창을 다시 보인다
      api.on('lock:changed', (x) => {
        if (!x.enabled || x.unlocked) void api.capture.reveal().catch(() => {})
        // 오래 내린 것을 버리지 않는다. 거기까지 이은 것을 잠금을 푼 뒤에 보인다
        else roller.current?.halt()
      })
    ]
    return () => { for (const f of off) f() }
  }, [])

  const close = (): void => void api.capture.close().catch(() => {})
  const forget = (id: number): Held[] => {
    const i = now.current.findIndex((x) => x.id === id)
    change((all) => all.filter((x) => x.id !== id))
    const rest = now.current
    setAt((x) => Math.max(0, Math.min(i >= 0 && i < x ? x - 1 : x, rest.length - 1)))
    if (annotating) {
      setAnnotating(false)
      void api.capture.resize(false).catch(toastError)
    }
    return rest
  }
  const discard = async (): Promise<void> => {
    if (!shot) return close()
    const marked = !!shot.work || !!board.current?.changed()
    if (marked && !(await confirm({ title: tr('캡처를 버릴까요?'), message: tr('단 주석도 함께 사라지며 되돌릴 수 없습니다.'), confirmLabel: tr('버리기'), danger: true }))) return
    await api.capture.drop(shot.id)
    if (!forget(shot.id).length) close()
  }
  const closeAll = async (): Promise<void> => {
    if (view.type === 'text') return endText(false)
    if (shots.length <= 1 && view.type === 'shots') return discard()
    if (shots.length && !(await confirm({ title: tr('캡처 {n}장을 버릴까요?', { n: shots.length }), message: tr('되돌릴 수 없습니다.'), confirmLabel: tr('버리기'), danger: true }))) return
    close()
  }
  leaveAll.current = () => once(closeAll)
  /** 내보낼 그림. 주석을 다는 중이면 지금까지 단 것을 합친다 */
  const ready = (): Pick<Held, 'picture' | 'work'> => {
    if (!annotating || !board.current?.changed()) return shot!
    const { canvas, rest } = board.current.draw()
    return { picture: canvas, work: rest }
  }
  const png = (): Promise<Uint8Array<ArrayBuffer>> => toBytes(ready().picture, 'image/png')
  const both = (): Promise<[Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer> | null]> => {
    const { picture, work } = ready()
    return Promise.all([toBytes(picture, 'image/png'), work && import('../common/annotate').then((m) => m.pack(work, 'image/png'))])
  }
  const attach = async (to: AttachTo): Promise<void> => {
    // 레이어 자료는 기록에 붙이거나 그림 편집으로 넘길 때만 함께 둔다. 복사와 파일로 저장에는 합친 그림만 나간다
    const [bytes, layers] = await both()
    const place = await api.capture.attach(shot!.id, bytes, to, layers)
    const rest = forget(shot!.id)
    // 본문에 넣었으면 앱의 창이 앞으로 와서 결과가 보인다
    if (to.type === 'here' && !rest.length) return close()
    if (rest.length) toast(tr('\'{title}\'에 붙였습니다.', { title: place.title || tr('제목 없음') }))
    else setView({ type: 'done', done: { how: 'attached', place, task: to.type === 'task' } })
  }
  /** 첫 단추로 한 일은 거기서 끝난다. 다른 단추로 했으면 이어서 붙이거나 고칠 수 있게 창을 둔다 */
  const finish = async (chosen: Finish, done: Finished, say: () => void): Promise<void> => {
    const { id, into, first } = shot!
    if (into || first !== chosen) return say()
    // 알리는 창에서 '폴더에서 보기'를 누를 수 있게 저장한 자리는 주 프로세스가 기억한다
    await api.capture.drop(id)
    if (forget(id).length) say()
    else setView({ type: 'done', done })
  }
  /** 읽은 글을 다 보았다. 글자만 얻으려고 찍은 그림은 버린다 */
  const endText = async (keep: boolean): Promise<void> => {
    if (view.type !== 'text') return
    await api.capture.stopText()
    if (keep || !view.once) return setView({ type: 'shots' })
    await api.capture.drop(view.id)
    if (forget(view.id).length) setView({ type: 'shots' })
    else close()
  }
  const showSaved = (id: number): void => void api.capture.showSaved(id).catch(toastError)
  const act: Act = {
    attach,
    copy: async () => {
      await api.capture.copy(shot!.id, await png())
      await finish('copy', { how: 'copied' }, () => toast(tr('복사했습니다.')))
    },
    save: async () => {
      const { id } = shot!
      const name = await api.capture.save(id, await png())
      const show = (): void => showSaved(id)
      await finish('file', { how: 'saved', name, show }, () => toast(tr('파일로 저장했습니다.'), { label: tr('폴더에서 보기'), run: show }))
    },
    saveAs: async () => {
      const { id } = shot!
      if (await api.capture.saveAs(id, await png())) toast(tr('파일로 저장했습니다.'), { label: tr('폴더에서 보기'), run: () => showSaved(id) })
    },
    // 읽는 동안에도 그만두기를 누를 수 있게 기다리지 않는다
    text: () => void readText({ id: shot!.id, picture: ready().picture }, false),
    annotate: async () => {
      if (annotating) return settle()
      await api.capture.resize(true)
      setAnnotating(true)
    },
    edit: canEdit ? async () => {
      await api.capture.edit(shot!.id, ...(await both()))
      if (!forget(shot!.id).length) close()
    } : null,
    discard
  }
  /** 두 번 눌러 두 번 붙는 일을 막는다. 실패하면 그림은 그대로 있다 */
  const once = async (f: () => Promise<void> | void): Promise<void> => {
    if (busy || board.current?.drawing()) return
    setBusy(true)
    try {
      await f()
    } catch (e) {
      toastError(e)
    } finally {
      setBusy(false)
    }
  }
  const back = (): void => (shots.length ? setView({ type: 'shots' }) : close())
  const leave = useRef(back)
  leave.current = back

  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    if (e.isComposing || e.defaultPrevented || document.querySelector('[role="dialog"], [role="alertdialog"]')) return
    const typing = (e.target as Element).matches('input, textarea')
    if (view.type === 'rolling') {
      // 단추에 초점이 있으면 그 단추가 받는다
      if (e.key === 'Escape') view.session?.cancel()
      else if (e.key === 'Enter' && !(e.target as Element).closest('button')) view.session?.finish()
      else return
    } else if (e.key === 'Escape') {
      if (view.type === 'text') void once(() => endText(false))
      else if (view.type !== 'shots') back()
      else if (annotating) settle()
      else void once(discard)
    } else if ((e.ctrlKey || e.metaKey) && shot && view.type === 'shots') {
      if (e.code === 'KeyC' && !typing) void once(act.copy)
      else if (e.code === 'KeyS') void once(e.shiftKey ? act.saveAs : act.save)
      else return
    } else return
    e.preventDefault()
  }
  useEffect(() => {
    const on = (e: KeyboardEvent): void => keys.current(e)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  return (
    <div className={s.root} data-large={annotating}>
      {/* 스크롤하는 동안 옮기면 읽는 자리를 가릴 수 있어 붙박아 둔다 */}
      <header className={`${s.head} ${view.type === 'rolling' ? '' : 'drag'}`}>
        <h1>{view.type === 'rolling' ? tr('스크롤 캡처') : view.type === 'text' ? tr('화면 글자 복사') : tr('화면 캡처')}</h1>
        {view.type === 'shots' && shot && <span className={s.dim}>{shot.picture.width} × {shot.picture.height}</span>}
        <span className={s.space} />
        <div className="no-drag">
          {view.type === 'shots' && shots.length > 1 && !annotating && (
            <>
              <IconButton icon={ChevronLeft} size="sm" label={tr('앞 캡처')} disabled={at === 0} onClick={() => setAt(at - 1)} />
              <span className={s.dim}>{at + 1}/{shots.length}</span>
              <IconButton icon={ChevronRight} size="sm" label={tr('다음 캡처')} disabled={at === shots.length - 1} onClick={() => setAt(at + 1)} />
            </>
          )}
          <IconButton icon={X} size="sm" label={tr('닫기')} onClick={() => void once(closeAll)} />
        </div>
      </header>
      {view.type === 'window' && <div className={s.wait} role="status">{tr('창을 찍는 중')}</div>}
      {view.type === 'rolling' && (view.session
        ? <Suspense fallback={<div className={s.wait}>{tr('여는 중')}</div>}><Rolling session={view.session} onCancel={() => view.session?.cancel()} /></Suspense>
        : <div className={s.wait} role="status">{tr('스크롤 캡처를 준비하는 중')}</div>)}
      {view.type === 'denied' && <Denied onClose={back} />}
      {view.type === 'error' && <Notice title={tr('찍지 못했습니다')} onClose={back}>{view.message}</Notice>}
      {view.type === 'done' && <Done done={view.done} onClose={close} />}
      {view.type === 'text' && <TextFound key={view.id} got={view.got} once={view.once} onClose={() => void once(() => endText(false))} onPicture={() => void once(() => endText(true))} />}
      {view.type === 'shots' && shot && (
        <>
          {annotating
            ? <Suspense fallback={<div className={s.wait}>{tr('여는 중')}</div>}><Marking key={shot.id} ref={board} held={shot} /></Suspense>
            : <Preview picture={shot.picture} />}
          {shot.notes.map((x) => <p key={x} className={s.warn} role="status">{x}</p>)}
          <Actions key={shot.id} into={shot.into} first={shot.first} annotating={annotating} busy={busy} act={act} run={(f) => void once(f)} />
        </>
      )}
    </div>
  )
}

function Preview({ picture }: { picture: HTMLCanvasElement }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // 큰 그림을 한 장 더 만들지 않고 가진 것을 그대로 보인다
    picture.setAttribute('role', 'img')
    picture.setAttribute('aria-label', tr('찍은 그림. 가로 {width}, 세로 {height}', { width: picture.width, height: picture.height }))
    box.current!.replaceChildren(picture)
  }, [picture])
  // 길게 이은 그림은 줄이면 띠처럼 가늘어진다. 폭에 맞추고 내려 보게 한다
  const isLong = picture.height > picture.width * 2
  // biome-ignore lint/a11y/noNoninteractiveTabindex: 내려 보는 곳이라 키보드로도 닿아야 한다
  return <div ref={box} className={s.preview} data-long={isLong} tabIndex={isLong ? 0 : undefined} />
}
