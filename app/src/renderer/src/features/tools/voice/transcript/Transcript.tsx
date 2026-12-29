/**
 * 녹음에서 말 찾기의 판. 맨 위가 찾는 칸이고, 늘 보이는 말은 스크롤하는 상자 밖에 있다.
 * 컴퓨터가 받아쓴 글이라 본문처럼 보이지 않게 옅게 적고, 본문에 넣는 길은 없다
 */
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Ear, Ellipsis, Search, SearchX, X } from 'lucide-react'
import { type KeyboardEvent, type ReactElement, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { HearOrder, SpeechJob, SpeechModel } from '../../../../../../shared/tools/speech'
import { type Voice, voiceClock } from '../../../../../../shared/tools/voice'
import { api } from '../../../../lib/api'
import { motion } from '../../../../lib/motion'
import { useUi } from '../../../../lib/store'
import { toastError } from '../../../../lib/toast'
import { confirm, Gem, Menu, type MenuItem } from '../../../../ui'
import type { Listener } from '../listener'
import { Job } from './Job'
import { type Item, Lines, type LinesHandle } from './Lines'
import { findIn, heardRow, type Hit, percent, type Row } from './model'
import s from './transcript.module.css'
import { useRows } from './useText'

/** 물결에 긋는 찾은 자리. 시각은 ms */
export interface Spot {
  at: number
  near: boolean
  pick: boolean
}
export interface TranscriptProps {
  voice: Voice
  job: SpeechJob | null
  /** 먼저 받아쓰는 기록의 제목 */
  ahead: string | null
  ear: Listener
  model: SpeechModel | null
  unsupported: boolean
  /** 다시 따라갈 때마다 커진다: 본문의 시각이나 띠에서 들었다 */
  woke: number
  /** 찾는 칸에 초점을 둘 때마다 커진다 */
  focus: number
  /** 전체 찾기에서 온 자리(ms) */
  goto: number | null
  /** 듣는 자리를 옮긴 뒤 본문의 줄을 칠한다 */
  heard(): void
  spots(list: Spot[] | null): void
  tossText(): void
  close(): void
}
const NO_ROWS: readonly Row[] = []
const TICK = 100
const short = (q: string): boolean => [...q.replace(/\s/g, '')].length < 3

export default function Transcript(p: TranscriptProps): ReactElement {
  const { voice, job, ear } = p
  const got = useRows(voice, job)
  const rows = got ?? NO_ROWS
  const mute = voice.url === null
  const [query, setQuery] = useState('')
  // 지울 때는 미루지 않는다: 전체 글이 곧바로 돌아와야 아래 화살표가 첫 줄로 간다
  const later = useDeferredValue(query)
  const word = (query && later).trim()
  const hits = useMemo(() => (word ? findIn(rows, word) : []), [rows, word])
  const [chosen, setChosen] = useState(0)
  const pick = hits.length ? Math.min(chosen, hits.length - 1) : -1
  const picked = pick >= 0 ? hits[pick]!.at : -1
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const lines = useRef<LinesHandle>(null)
  const input = useRef<HTMLInputElement>(null)
  const follow = useRef(true)
  const on = mute || !ear.touched ? -1 : heardRow(rows, ear.now)
  const playing = ear.playing
  const long = voice.duration || (rows.at(-1)?.to ?? 0)

  useEffect(() => {
    if (!playing) return
    const t = setInterval(redraw, TICK)
    return () => clearInterval(t)
  }, [playing])
  // 듣는 줄이 바뀌면 따라간다. 찾는 동안에는 따라가지 않는다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 줄이 바뀔 때만 굴린다
  useEffect(() => {
    if (on >= 0 && playing && follow.current && !word) lines.current?.reveal(on, smooth())
  }, [on])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 바깥에서 들었을 때만
  useEffect(() => {
    follow.current = true
    redraw()
    if (p.woke && on >= 0 && !word) lines.current?.reveal(on, smooth())
  }, [p.woke])
  useEffect(() => {
    if (p.focus) input.current?.focus()
  }, [p.focus])
  /** 전체 찾기에서 왔으면 그 줄을 골라 보이고 듣는 자리만 옮긴다. 소리는 내지 않는다 */
  const went = useRef<number | null>(null)
  useEffect(() => {
    if (p.goto === null || went.current === p.goto || !rows.length) return
    went.current = p.goto
    const row = heardRow(rows, p.goto)
    if (row < 0) return
    ear.seek(rows[row]!.from)
    p.heard()
    follow.current = false
    lines.current?.reveal(row, false)
    lines.current?.focus(row)
  }, [p.goto, rows, ear, p.heard])
  const { spots } = p
  useEffect(() => {
    spots(word ? hits.map((h, i) => ({ at: rows[h.at]!.from, near: h.near, pick: i === pick })) : null)
    return () => spots(null)
  }, [word, hits, pick, rows, spots])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 고른 결과가 바뀌면 그 줄로 간다
  useEffect(() => {
    if (picked >= 0) lines.current?.reveal(picked, false)
  }, [picked, word])

  /** 새로 붙은 줄만 한 번 떠오른다 */
  const count = useRef<{ voice: string; n: number } | null>(null)
  const fresh = job && count.current?.voice === voice.id && rows.length > count.current.n ? count.current.n : Number.POSITIVE_INFINITY
  useEffect(() => {
    if (got) count.current = { voice: voice.id, n: got.length }
  }, [got, voice.id])

  const play = (row: number): void => {
    follow.current = true
    ear.play(rows[row]!.from)
    p.heard()
    redraw()
  }
  const clear = (): void => {
    setQuery('')
    setChosen(0)
  }
  /** 찾기를 지우고 전체 글의 그 줄로 */
  const around = (row: number): void => {
    clear()
    follow.current = false
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        lines.current?.reveal(row, false)
        lines.current?.focus(row)
      })
    )
  }
  const step = (d: number): void => {
    if (hits.length) setChosen((pick + d + hits.length) % hits.length)
  }
  const keys = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (query) step(e.key === 'ArrowDown' ? 1 : -1)
      else if (e.key === 'ArrowDown') {
        const first = rows.findIndex((r) => r.kind !== 'quiet')
        if (first >= 0) lines.current?.focus(first)
      }
    } else if (e.key === 'Enter' && picked >= 0 && !mute) {
      e.preventDefault()
      play(picked)
    }
  }
  const esc = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.nativeEvent.isComposing) return
    e.preventDefault()
    e.stopPropagation()
    if (!query) {
      p.close()
      return
    }
    const row = picked
    if (row >= 0) around(row)
    else clear()
  }

  const order = (what: HearOrder): void => void api.voice.hear(voice.id, what).catch(toastError)
  const quit = async (): Promise<void> => {
    if (!job) return
    const message = tr('여기까지 받아쓴 글({percent}%)을 지웁니다. 되돌릴 수 없습니다. 녹음은 그대로 있습니다.', { percent: percent(job) })
    if (await confirm({ title: tr('받아쓰기를 그만둘까요?'), message, confirmLabel: tr('그만두고 지우기'), danger: true })) order('cancel')
  }
  const again = async (): Promise<void> => {
    const message = tr('지금 있는 글은 첨부 휴지통에 30일 동안 둡니다. 같은 녹음이라 글이 거의 달라지지 않을 수 있습니다.')
    if (await confirm({ title: tr('다시 받아쓸까요?'), message, confirmLabel: tr('다시 받아쓰기') })) order('again')
  }
  const copy = async (): Promise<void> => {
    const info = await api.app.info()
    await api.clipboard.write({ text: [`DotMemo ${info.version}`, info.platform, job?.fail ?? '', job?.detail ?? ''].join('\n') })
  }
  const menu = (): MenuItem[] => [
    ...(voice.url !== null && p.model?.ready && !p.model.off && !p.unsupported
      ? [{ label: tr('다시 받아쓰기…'), onSelect: () => void again().catch(toastError) }]
      : []),
    { label: tr('받아쓴 글만 지우기'), danger: true, onSelect: p.tossText }
  ]

  const items: Item[] = []
  const partly = !!job && !job.checking
  const soFar = partly ? tr('아직 {time}까지만 받아썼습니다. 나머지에서 더 나올 수 있습니다.', { time: voiceClock(job.at * 1000) }) : ''
  const twoLetters = word && short(word) ? tr('두 글자까지는 적은 그대로만 찾습니다. 세 글자부터 비슷한 말도 찾습니다.') : ''
  if (word && hits.length) {
    const part = (same: boolean): void => {
      const list: Hit[] = hits.filter((h) => h.near !== same)
      if (list.length) items.push({ k: 'sect', same, count: list.length }, ...list.map((hit): Item => ({ k: 'row', row: hit.at, hit })))
    }
    part(true)
    part(false)
    const note = [soFar, twoLetters].filter(Boolean).join(' ')
    if (note) items.push({ k: 'hint', text: note })
  } else if (!word && rows.length) {
    items.push(...rows.map((_, row): Item => ({ k: 'row', row })))
    const text =
      job?.state === 'running'
        ? tr('여기까지 받아썼습니다. 이어서 채워집니다.')
        : job
          ? tr('{all} 가운데 {now}까지', { all: voiceClock(job.total * 1000), now: voiceClock(job.at * 1000) })
          : tr('받아쓴 글의 끝')
    items.push({ k: 'tail', text, live: job?.state === 'running' })
  }
  const missed = rows.filter((r) => r.kind === 'unheard').length
  const bare = !!job && !rows.length && job.state !== 'running'
  const side = !playing || follow.current || word || on < 0 ? 0 : (lines.current?.side(on) ?? 0)
  const share = on >= 0 ? Math.max(0, Math.min(1, (ear.now - rows[on]!.from) / Math.max(1, rows[on]!.to - rows[on]!.from))) : 0

  return (
    <section
      className={s.panel}
      aria-label={tr('받아쓴 글')}
      tabIndex={-1}
      data-say={job ? (job.state === 'running' ? 'run' : job.state === 'waiting' ? 'wait' : job.state === 'paused' ? 'stop' : 'bad') : undefined}
      data-mute={mute || undefined}
      data-bare={bare || undefined}
      data-transcript
      style={{ '--time-w': long >= 3_600_000 ? '56px' : '46px' } as React.CSSProperties}
      onKeyDown={esc}
    >
      <div className={s.head}>
        <label className={s.find}>
          <Search size={16} />
          <input
            ref={input}
            type="text"
            value={query}
            placeholder={tr('녹음에서 말 찾기')}
            aria-label={tr('녹음에서 찾을 말')}
            spellCheck={false}
            autoComplete="off"
            disabled={bare}
            onChange={(e) => {
              setQuery(e.target.value)
              setChosen(0)
            }}
            onKeyDown={keys}
          />
          {word && hits.length > 0 && (
            <output aria-label={tr('{all}개 가운데 {n}번째', { all: hits.length, n: pick + 1 })}>
              {pick + 1} / {hits.length}
            </output>
          )}
          {query && (
            <span className={s.step}>
              {hits.length > 1 && (
                <>
                  <button type="button" className={s.ib} aria-label={tr('이전')} onClick={() => step(-1)}>
                    <ChevronUp size={16} />
                  </button>
                  <button type="button" className={s.ib} aria-label={tr('다음')} onClick={() => step(1)}>
                    <ChevronDown size={16} />
                  </button>
                </>
              )}
              <button
                type="button"
                className={s.ib}
                aria-label={tr('찾을 말 지우기')}
                onClick={() => {
                  clear()
                  input.current?.focus()
                }}
              >
                <X size={14} />
              </button>
            </span>
          )}
        </label>
        {!job && rows.length > 0 && (
          <Menu
            align="end"
            trigger={
              <button type="button" className={s.ib} aria-label={tr('받아쓴 글 메뉴')}>
                <Ellipsis size={16} />
              </button>
            }
            items={menu}
          />
        )}
        <button type="button" className={s.ib} aria-label={tr('닫기')} onClick={p.close}>
          <X size={16} />
        </button>
      </div>
      <p className={s.warn} role="note">
        <Ear size={14} />
        <span>
          {mute
            ? tr('컴퓨터가 받아쓴 글이라 틀린 곳이 있습니다. 소리가 없어 확인할 수 없습니다.')
            : tr('컴퓨터가 받아쓴 글이라 틀린 곳이 있습니다. 숫자, 날짜, 이름은 줄을 눌러 다시 들어 확인하세요.')}
        </span>
      </p>
      {job && (
        <Job
          job={job}
          ahead={p.ahead}
          order={order}
          quit={() => void quit().catch(toastError)}
          copy={() => void copy().catch(toastError)}
          settings={() => useUi.getState().showDialog('settings', 'tools')}
        />
      )}
      <div className={s.box}>
        {word && !hits.length ? (
          <div className={s.none} role="status">
            <Gem icon={SearchX} />
            <b>{tr('받아쓴 글에는 없습니다')}</b>
            <p>{tr('틀리게 받아썼을 수 있으니 다른 낱말로도 찾아보세요.')}</p>
            <ul>
              {[soFar, twoLetters, !partly && missed > 0 && tr('받아쓰지 못한 구간 {n}곳에는 있을 수 있습니다.', { n: missed })].filter(Boolean).map((x) => (
                <li key={x as string}>{x}</li>
              ))}
            </ul>
          </div>
        ) : !rows.length && job?.state === 'running' ? (
          <div className={s.soon}>
            <p>{tr('첫 줄은 몇 분 안에 나옵니다. 그동안 다른 일을 하세요.')}</p>
            <i style={{ width: '82%' }} />
            <i style={{ width: '64%' }} />
            <i style={{ width: '74%' }} />
          </div>
        ) : (
          <Lines
            ref={lines}
            rows={rows}
            items={items}
            on={on}
            share={share}
            pick={picked}
            mute={mute}
            fresh={fresh}
            play={play}
            around={around}
            up={() => input.current?.focus()}
            moved={() => {
              follow.current = false
            }}
          />
        )}
        {side !== 0 && (
          <button
            type="button"
            className={s.jump}
            onClick={() => {
              follow.current = true
              lines.current?.reveal(on, smooth())
              redraw()
            }}
          >
            {side < 0 ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
            {tr('듣는 곳으로')}
            <span>{voiceClock(ear.now)}</span>
          </button>
        )}
      </div>
    </section>
  )
}
const smooth = (): boolean => motion() === 'normal'
