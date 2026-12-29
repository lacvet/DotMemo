/** 모으는 동안의 창: 찾기, 목록, 미리 보기, 할 일, 상태. 글쇠만으로 모두 된다 */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ClipboardList, ImageOff, SearchX } from 'lucide-react'
import { type KeyboardEvent, type MouseEvent, type ReactElement, useLayoutEffect, useRef, useState } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { ClipFilter, ClipRow, ClipSep, ClipsState, CopyAs } from '../../../../../../shared/tools/clips'
import { api, isMac } from '../../../../lib/api'
import { cx } from '../../../../lib/format'
import { toastError } from '../../../../lib/toast'
import { Button, EmptyState, Flip, Kbd } from '../../../../ui'
import card from '../clips.module.css'
import { Band } from './Band'
import { Bar } from './Bar'
import { Head } from './Head'
import s from './list.module.css'
import { can, current, groups, keyAct, numbers, type Zone } from './model'
import { Merged, Preview } from './Preview'
import { rowId, Rows } from './Rows'
import { type SheetName, Sheets } from './Sheets'
import { useHints } from './useHints'
import { useClock } from './useMinutes'

const run = (p: Promise<unknown>): void => void p.catch(toastError)

export function ListWindow({ state: x }: { state: ClipsState }): ReactElement {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<ClipFilter>('all')
  const [at, setAt] = useState<string | null>(null)
  const [picked, setPicked] = useState<ClipRow[]>([])
  const [zone, setZone] = useState<Zone>('find')
  const [sep, setSep] = useState<ClipSep>(x.sep)
  const [sheet, setSheet] = useState<SheetName | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const hints = useHints()
  const now = useClock()
  const index = useRef(0)
  const find = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const keepButton = useRef<HTMLButtonElement>(null)
  const found = useQuery({ queryKey: ['clips', 'list', q, kind], queryFn: () => api.clips.list(q, kind), placeholderData: keepPreviousData, staleTime: 0 })
  const data = found.data
  const rows = data?.rows ?? []
  const row = current(rows, at, index.current)
  const empty = data?.total === 0
  const paused = x.stopped || x.blocked || !!x.paused

  useLayoutEffect(() => {
    if (!row) return
    index.current = rows.indexOf(row)
    if (at !== row.id) setAt(row.id)
  })
  // 고른 줄이 바뀔 때만 따라간다. 새것이 들어와도 스크롤은 그대로다
  useLayoutEffect(() => {
    if (row?.id) document.getElementById(rowId(row.id))?.scrollIntoView({ block: 'nearest' })
  }, [row?.id])

  const home = (): HTMLElement | null => (zone === 'list' ? list.current : find.current)
  const select = (id: string | undefined): void => { if (id) setAt(id) }
  // 창이 열리며 초점이 옮겨 가므로, 단추를 누른 일이 끝난 뒤에 연다
  const open = (name: SheetName): void => void setTimeout(() => setSheet(name))
  const toggle = (target: ClipRow): void => {
    if (target.kind === 'hidden') return
    setPicked((p) => (p.some((r) => r.id === target.id) ? p.filter((r) => r.id !== target.id) : [...p, target]))
  }
  const send = (ids: string[], as: CopyAs): void => {
    setFailed(null)
    api.clips.copy(ids, as, sep).catch((e: unknown) => setFailed((e as Error).message))
  }
  /** one: Ctrl+숫자로 가리킨 줄. 없으면 고른 것들 */
  const copy = (plain: boolean, one?: ClipRow): void => {
    const as: CopyAs = plain ? 'plain' : 'rich'
    if (!one && picked.length) {
      send(picked.map((r) => r.id), as)
      return
    }
    // 찾은 것이 아직 오지 않았으면 보이는 것은 앞의 결과다. 새 결과의 첫 줄을 넣는다
    if (!one && found.isPlaceholderData) {
      api.clips.list(q, kind).then((next) => {
        const first = current(next.rows, null, 0)
        if (first && first.kind !== 'hidden') send([first.id], as)
      }).catch(toastError)
      return
    }
    const target = one ?? row
    if (!target) return
    // 숨긴 줄은 넣지 않고 '남기기'로 간다. 두 번 눌러야 남는다
    if (target.kind === 'hidden') keepButton.current?.focus()
    else if (!plain || !target.picture) send([target.id], as)
  }
  // 앱의 스니펫은 여기에서 지우지 않는다
  const remove = (): void => {
    if (!picked.length && row?.kind === 'snippet') return
    if (picked.length) {
      run(api.clips.remove(picked.map((r) => r.id)))
      setPicked([])
    } else if (row) run(api.clips.remove([row.id]))
  }
  const pin = (): void => {
    if (can(row, picked.length).pin) run(api.clips.pin(row!.id, !row!.pinned))
  }
  const move = (to: number): void => select(rows[Math.max(0, Math.min(rows.length - 1, to))]?.id)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    // 메뉴는 따로 그려지지만 글쇠는 여기로 올라온다
    if (sheet || !e.currentTarget.contains(e.target as Node)) return
    const inZone = e.target === find.current ? 'find' : e.target === list.current ? 'list' : null
    const mod = e.ctrlKey || e.metaKey
    const pressed = { key: e.key, code: e.code, mod, alt: e.altKey, composing: e.nativeEvent.isComposing }
    const act = keyAct(pressed, inZone ?? 'list', { index: index.current, query: q })
    // 다른 단추에 있을 때는 Ctrl을 누른 글쇠와 Esc만 듣는다
    if (!act || (!inZone && !mod && act.do !== 'back')) return
    // 누르고 있을 때 되풀이하는 것은 옮기기뿐이다. 지우기가 잇달지 않게
    if (e.repeat && !['move', 'type', 'find'].includes(act.do)) {
      e.preventDefault()
      return
    }
    if (act.do === 'back') {
      if (picked.length) setPicked([])
      else if (q) {
        setQ('')
        setAt(null)
      } else if (e.target !== keepButton.current) return
      // '남기기'에 잘못 들어왔으면 창을 닫지 않고 있던 자리로 돌아간다
      e.preventDefault()
      home()?.focus()
      return
    }
    if (act.do === 'type') {
      find.current?.focus()
      return
    }
    e.preventDefault()
    if (act.do === 'move') {
      if (inZone === 'find') list.current?.focus()
      move(index.current + act.by)
    } else if (act.do === 'edge') move(act.to === 'first' ? 0 : rows.length - 1)
    else if (act.do === 'find') find.current?.focus()
    else if (act.do === 'copy') {
      const one = act.nth ? rows.filter((r) => r.kind !== 'hidden')[act.nth - 1] : undefined
      if (!act.nth || one) copy(act.plain, one)
    } else if (act.do === 'select') { if (row) toggle(row) } else if (act.do === 'delete') remove()
    // 바로 연다. 이어 친 Enter가 목록에 닿아 복사되지 않게
    else if (act.do === 'record' || act.do === 'task') { if (can(row, picked.length)[act.do]) setSheet(act.do) } else pin()
  }

  // 누르고 있는 Enter와 Space가 옮겨 간 단추, 메뉴, 열린 칸을 누르지 않게 한다. 먼저 받아서 막는다
  const held = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (!e.repeat || !(e.key === 'Enter' || (e.key === ' ' && !(e.target instanceof HTMLInputElement)))) return
    e.preventDefault()
    e.stopPropagation()
  }

  const click = (target: ClipRow, e: MouseEvent): void => {
    list.current?.focus()
    if (e.ctrlKey || e.metaKey) {
      // 처음 더 고를 때는 고르고 있던 줄이 첫째다
      if (!picked.length && row && row.id !== target.id && row.kind !== 'hidden') setPicked([row])
      toggle(target)
    }
    setAt(target.id)
  }

  /** 맨 아래의 글쇠 안내. 비어 있으면 볼 글쇠가 없다 */
  const hint = (): ReactElement | null => {
    if (empty) return null
    if (picked.length) return <><Kbd>Esc</Kbd>{tr('고르기 풀기')}</>
    if (row?.kind === 'hidden') return <><Kbd>Enter</Kbd>{tr('‘남기기’로 가기')}</>
    if (zone === 'list') return <><Kbd>Space</Kbd>{tr('여러 개')}</>
    return <><Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>{tr('누르면 글쇠가 보임')}</>
  }

  const nothing = (): ReactElement => {
    if (empty) {
      return (
        <EmptyState icon={ClipboardList} title={tr('아직 모은 것이 없습니다')}>
          <p>
            {tr('다른 앱에서 복사하면 여기에 쌓입니다.')}<br />
            {x.files ? tr('{n}일이 지나면 지웁니다.', { n: Number(x.period) }) : tr('앱을 끄면 지웁니다.')}
          </p>
        </EmptyState>
      )
    }
    if (kind === 'image' && !x.pictures && !q) {
      return (
        <EmptyState icon={ImageOff} title={tr('그림은 모으지 않습니다')}>
          <p>{tr('회사 정책이 화면 캡처를 꺼 두어서, 복사한 그림도 남기지 않습니다.')}</p>
        </EmptyState>
      )
    }
    return (
      <EmptyState icon={SearchX} title={tr('찾은 것이 없습니다')}>
        <p>{tr('그림 속의 글과 가린 번호는 찾을 수 없습니다.')}</p>
        {kind !== 'all' && <Button size="sm" onClick={() => { setKind('all'); find.current?.focus() }}>{tr('모두에서 찾기')}</Button>}
      </EmptyState>
    )
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 창 안의 글쇠를 한곳에서 듣는다
    <div className={cx(card.card, s.window)} role="dialog" aria-label={tr('클립보드 모음')} onKeyDown={onKeyDown} onKeyDownCapture={held}>
      <div className={s.inside} inert={sheet !== null}>
        <Head
          state={x} q={q} kind={kind} active={row && rowId(row.id)} find={find} back={home} run={run} onWiped={() => setPicked([])}
          onFind={(v) => { setQ(v); setAt(null) }} onFocus={() => setZone('find')} onKind={setKind} onSheet={open}
        />
        <Band state={x} now={now} failed={failed} clearFailed={() => setFailed(null)} empty={() => setSheet('empty')} />
        <div
          ref={list} id="clips-list" className={s.list} role="listbox" aria-label={tr('모은 것')} aria-multiselectable
          aria-activedescendant={row && rowId(row.id)} tabIndex={0} onFocus={(e) => { if (e.target === e.currentTarget) setZone('list') }}
        >
          {data && (rows.length
            ? <Rows
                groups={groups(rows, now)} q={q} now={now} currentId={row?.id} picked={picked.map((r) => r.id)}
                keys={hints ? numbers(rows) : null} onPick={click} onCopy={(r) => copy(false, r)}
              />
            : nothing())}
          <Flip of={list} sig={rows.map((r) => r.id).join()} />
        </div>
        {picked.length
          ? <Merged rows={picked} sep={sep} onSep={setSep} />
          : row && <Preview row={row} q={q} now={now} keepRef={keepButton} onDelete={remove} onMarkdown={() => send([row.id], 'markdown')}
              onKeep={() => { run(api.clips.keep(row.id)); home()?.focus() }} />}
        {!empty && <Bar row={row} picked={picked.length} hints={hints} back={home} onCopy={(plain) => copy(plain)} onPin={pin}
          onName={() => open('name')} onDelete={remove} onSheet={open} />}
        <footer className={s.foot}>
          <span className={s.live} data-paused={paused || undefined}><i />{paused ? tr('멈춤@@상태') : tr('모으는 중')}</span>
          {x.skipped > 0 && <span title={tr('비밀번호 앱이 표시해 둔 것은 읽지 않고 넘어갑니다.')}>{tr('오늘 {n}번 넘어감', { n: x.skipped })}</span>}
          <span className={s.hint}>{hint()}</span>
        </footer>
      </div>
      {sheet && (
        <Sheets
          name={sheet} state={x} row={row} rows={picked.length ? picked : row && row.kind !== 'hidden' ? [row] : []} sep={sep}
          onClose={() => setSheet(null)} back={home}
          run={(p) => {
            // 지우거나 끄는 칸이다. 골라 둔 것도 푼다
            if (sheet !== 'name') setPicked([])
            run(p)
          }}
        />
      )}
    </div>
  )
}
