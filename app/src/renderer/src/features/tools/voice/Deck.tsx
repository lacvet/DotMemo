/** 기록 화면의 녹음: 머리줄 아래의 띠와 본문 옆의 시각을 잇는다 */
import { tr } from '../../../../../shared/i18n'
import { ShieldCheck } from 'lucide-react'
import { lazy, type ReactElement, Suspense, useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { type Tossed, voiceLong, voiceThat } from '../../../../../shared/tools/voice'
import { api } from '../../../lib/api'
import { useLang } from '../../../lib/lang'
import type { LineTrack, OpenTrack } from '../../../lib/line-track'
import { toast, toastError } from '../../../lib/toast'
import { confirm } from '../../../ui'
import s from './deck.module.css'
import { Listen } from './Listen'
import { Listener } from './listener'
import { elapsed, useVoice } from './live'
import { LiveStrip, Tell } from './LiveStrip'
import { Margin, scrollerOf } from './margin'
import { heardAt, idOf, keyOf, startOf } from './model'
import { NoteVoices } from './note'
import { Key } from './transcript/Key'
import { useTranscribe } from './transcript/useTranscribe'

export { default as done } from './transcript/done'
const Transcript = lazy(() => import('./transcript/Transcript'))
const AskText = lazy(() => import('./transcript/AskText'))

const liveIn = (entryId: string) => useVoice.getState().live?.entry?.id === entryId ? useVoice.getState().live : null

/** 화면과 함께 살고 죽는 것. 화면이 사라져도 note는 마지막 저장까지 스스로 본다 */
function useDesk(entryId: string): { note: NoteVoices; ear: Listener } | null {
  const [desk, setDesk] = useState<{ note: NoteVoices; ear: Listener } | null>(null)
  useEffect(() => {
    const ear = new Listener()
    const note = new NoteVoices(entryId, {
      api: api.voice, clock: () => performance.now(), failed: (e) => console.error('[voice] 줄의 시각', e),
      stamp: () => {
        const live = liveIn(entryId)
        if (live) return live.phase === 'live' && live.id !== null ? { voice: live.id, at: elapsed() } : null
        return ear.playing && ear.voice ? { voice: ear.voice.id, at: ear.now } : null
      }
    })
    setDesk({ note, ear })
    return () => {
      note.close()
      ear.close()
    }
  }, [entryId])
  return desk
}

/** 편집기를 바꾸면 앞의 통로는 바로 놓는다 */
function useTrack(open: OpenTrack | null): LineTrack | null {
  const [got, setGot] = useState<{ open: OpenTrack; track: LineTrack } | null>(null)
  useEffect(() => {
    let here = true
    open?.().then((track) => { if (here) setGot({ open, track }) }, toastError)
    return () => { here = false }
  }, [open])
  return got && got.open === open ? got.track : null
}

export default function Deck({ entryId, readOnly, track }: { entryId: string; readOnly: boolean; track: OpenTrack | null }): ReactElement | null {
  const desk = useDesk(entryId)
  const lines = useTrack(track)
  // 바깥이 다시 그려지지 않아도 언어가 바뀌면 띠와 판을 다시 그린다
  useLang()
  return desk && <Board {...desk} entryId={entryId} readOnly={readOnly} track={lines} />
}

function Board({ note, ear, entryId, readOnly, track }: { note: NoteVoices; ear: Listener; entryId: string; readOnly: boolean; track: LineTrack | null }): ReactElement {
  const live = useVoice((x) => (x.live?.entry?.id === entryId ? x.live : null))
  const saving = useVoice((x) => x.saving)
  const rescued = useVoice((x) => x.rescued[entryId])
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [chosen, choose] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const margin = useRef<Margin | null>(null)
  const wave = useRef<(() => void) | null>(null)
  /** 사람이 굴리거나 적기 시작하면 따라가지 않는다 */
  const follow = useRef(true)
  const on = useRef<string | null>(null)

  const id = live?.id ?? null
  const done = note.voices.filter((v) => v.id !== id)
  const voice = done.find((v) => v.id === chosen) ?? done.at(-1) ?? null
  const now = useRef({ live, voice })
  now.current = { live, voice }
  const speech = useTranscribe(entryId, voice, done, choose)
  const { wake } = speech

  // ── 표와 맞추기 ──
  useEffect(() => {
    const read = (): void => void note.refresh().catch(toastError)
    let timer: ReturnType<typeof setTimeout> | undefined
    note.onChange = redraw
    note.onMove = () => {
      margin.current?.update()
      wave.current?.()
    }
    ear.onChange = redraw
    ear.onFail = (e) => setFailed(e instanceof Error ? e.message : String(e))
    read()
    const offs = [
      api.on('data:changed', ({ scope }) => {
        if (scope !== 'attachments' && scope !== 'all') return
        clearTimeout(timer)
        timer = setTimeout(read, 30)
      }),
      api.on('voice:marks', (x) => { if (x.entryId === entryId) note.take(x.body, x.marks) })
    ]
    return () => {
      clearTimeout(timer)
      for (const off of offs) off()
    }
  }, [note, ear, entryId])
  // 새로 시작했거나 끝났다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 녹음이 바뀔 때만 다시 읽는다
  useEffect(() => { if (id !== null || note.ready) void note.refresh().catch(toastError) }, [id, note])
  useEffect(() => { if (live?.id) note.flagged(live.id, live.flags) }, [live, note])
  useEffect(() => note.follow(track), [note, track])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 다른 녹음이나 다른 파일로 바뀔 때만 다시 연다
  useEffect(() => {
    setFailed(null)
    ear.use(live ? null : voice)
  }, [ear, voice, !live])

  // ── 줄의 시각 ──
  const heard = useCallback((): string | null => {
    const v = now.current.voice
    if (now.current.live || !v || !track || !ear.touched) return null
    const m = heardAt(note.marks.filter((x) => x.voice === v.id && x.kind === 'line'), ear.now, (x) => track.text(keyOf(x)) !== null)
    return m && keyOf(m)
  }, [note, ear, track])
  /** 듣는 줄이 바뀌었으면 칠하고, 보이지 않으면 따라간다 */
  const step = useCallback((): void => {
    const key = heard()
    if (key === on.current) return
    on.current = key
    margin.current?.mark(key)
    if (key !== null && follow.current && ear.playing) margin.current?.show(key)
  }, [heard, ear])
  const play = useCallback((): void => {
    follow.current = true
    ear.toggle()
    step()
    wake()
  }, [ear, step, wake])
  useEffect(() => {
    if (!track) return
    const press = (key: string): void => {
      const m = idOf(key)
      const v = note.voices.find((x) => x.id === m.voice)
      if (!v?.url || now.current.live) return
      choose(v.id)
      ear.use(v)
      follow.current = true
      ear.play(startOf(m.at, v.levels))
      step()
      wake()
    }
    const made = new Margin(track, {
      press,
      look: () => ({ live: !!now.current.live, on: on.current, voice: now.current.live?.id ?? now.current.voice?.id ?? null, plays: (v) => !!note.voices.find((x) => x.id === v)?.url })
    })
    margin.current = made
    const box = scrollerOf(track.root)
    const stop = (): void => { follow.current = false }
    const off = new AbortController()
    for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown']) box?.addEventListener(e, stop, { passive: true, signal: off.signal })
    return () => {
      off.abort()
      made.close()
      margin.current = null
    }
  }, [track, note, ear, step, wake])
  // 시각이 늘거나 녹음이 끝나거나 자리를 옮겼다
  useEffect(() => {
    step()
    margin.current?.update()
  })

  // ── 할 일 ──
  const run = (f: () => Promise<unknown>) => (): void => void f().catch(toastError)
  const save = async (): Promise<void> => {
    const x = await api.voice.save(voice!.id)
    if (x) toast(tr('‘{folder}’ 폴더에 저장했습니다: {file}', { folder: x.folder, file: x.file }), { label: tr('폴더에서 보기'), run: run(() => api.voice.reveal(voice!.id)) })
  }
  const toss = async (what: Tossed = 'sound'): Promise<void> => {
    const { id: gone, duration, transcript, url } = voice!
    // 글이 있는 녹음의 소리만 지우면 틀린 글을 다시 확인할 길이 없어진다
    if (what === 'sound' && transcript !== null) {
      const message = tr('소리를 지우면 틀린 글을 다시 들어 확인할 수 없습니다. 소리는 첨부 휴지통에 30일 동안 남습니다.')
      if (!(await confirm({ title: tr('소리만 지울까요?'), message, confirmLabel: tr('소리만 지우기'), danger: true }))) return
    }
    ear.pause()
    await api.voice.toss(gone, what)
    const length = voiceLong(duration)
    const said = what === 'text' && url !== null ? tr('받아쓴 글을 지웠습니다. 녹음은 그대로입니다.')
      : what === 'sound' && transcript !== null ? tr('{length}짜리 소리를 지웠습니다. 받아쓴 글은 남아 있습니다.', { length })
        : transcript === null ? tr('{length}짜리 녹음을 지웠습니다. 적은 글은 그대로입니다.', { length })
          : duration > 0 ? tr('{length}짜리 녹음과 받아쓴 글을 지웠습니다. 적은 글은 그대로입니다.', { length }) : tr('받아쓴 글을 지웠습니다.')
    toast(said, { label: tr('실행 취소'), run: run(() => api.voice.untoss(gone)) })
  }
  const mark = (f: () => Promise<unknown>): void => void f().then(() => note.refresh()).catch(toastError)
  if (live && live.phase !== 'ask') return <LiveStrip live={live} />
  if (!voice) return <></>
  const calm = (): void => useVoice.setState((x) => ({ rescued: Object.fromEntries(Object.entries(x.rescued).filter(([k]) => k !== entryId)) }))
  return (
    <>
      <Listen
        ear={ear} voice={voice} voices={done} marks={note.marks} readOnly={readOnly} textOf={(key) => track?.text(key) ?? null} heard={step} redraw={wave} choose={choose} play={play}
        record={run(() => api.voice.start(entryId))} save={run(save)} toss={(what) => void toss(what).catch(toastError)} spots={speech.spots}
        speech={speech.say && <Key ref={speech.button} say={speech.say} job={speech.job} open={speech.shown} press={speech.press} />}
        flag={(at) => mark(() => api.voice.flag(Math.round(at), voice.id))} unflag={(at) => mark(() => api.voice.unflag(voice.id, at))}
      />
      {voice.url === null && (voice.lost || voice.transcript === null)
        ? <Tell><span>{tr('소리 파일을 찾을 수 없습니다. 첨부 휴지통에 있거나, 다른 컴퓨터에서 아직 오지 않았을 수 있습니다.')}</span></Tell>
        : failed !== null
          ? <Tell><span>{failed}</span><button type="button" className={s.btn} onClick={() => setFailed(null)}>{tr('확인')}</button></Tell>
          : saving && done.some((v) => v.id === saving.voice)
            ? <Tell calm icon={ShieldCheck}><span>{tr('파일로 저장하는 중입니다 · {percent}%', { percent: Math.round(saving.ratio * 100) })}</span><button type="button" className={s.btn} onClick={run(() => api.voice.stopSave())}>{tr('그만두기')}</button></Tell>
            : rescued !== undefined && (
              <Tell calm icon={ShieldCheck}>
                <span>{tr('컴퓨터가 꺼지기 전까지 녹음한 {length} 이 기록에 붙였습니다. 마지막 몇 초는 빠졌을 수 있습니다.', { length: voiceThat(rescued) })}</span>
                <button type="button" className={s.btn} onClick={calm}>{tr('확인')}</button>
              </Tell>
            )}
      {speech.shown && (
        <Suspense fallback={null}>
          <Transcript
            key={voice.id} voice={voice} job={speech.job} ahead={speech.ahead} ear={ear} model={speech.model} unsupported={speech.unsupported} woke={speech.woke} focus={speech.focus} goto={speech.goto}
            heard={step} spots={speech.setSpots} tossText={() => void toss('text').catch(toastError)} close={speech.close}
          />
        </Suspense>
      )}
      {speech.asking && <Suspense fallback={null}><AskText duration={voice.duration} go={speech.agree} quit={speech.refuse} /></Suspense>}
    </>
  )
}
