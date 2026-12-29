/** 지금 하고 있는 녹음. 창마다 한 벌 둔다. 첫 화면이 읽는 코드라 작게 둔다 */
import { sentences, tr } from '../../../../../shared/i18n'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { create } from 'zustand'
import { OPEN_VOICE, type VoiceKept, type VoiceLive, voiceLong, type VoicePulse, type VoiceSaving, voiceThat } from '../../../../../shared/tools/voice'
import { api } from '../../../lib/api'
import { currentEntryId, useUi } from '../../../lib/store'
import { toastError, useToasts } from '../../../lib/toast'

interface VoiceState {
  live: VoiceLive | null
  saving: VoiceSaving | null
  /** 녹음하기 전의 안내를 이 창에서 보인다 */
  asking: boolean
  /** 꺼졌다 켠 뒤 되살린 녹음의 길이. 기록마다 확인할 때까지 보인다 */
  rescued: Readonly<Record<string, number>>
}
export const useVoice = create<VoiceState>()(() => ({ live: null, saving: null, asking: false, rescued: {} }))
/** 1초에 다섯 번 바뀌므로 화면 상태로 두지 않는다. 보이는 쪽이 필요할 때 읽는다 */
export const beat = { now: 0, bytes: 0, recent: [] as number[], at: 0 }
/** 물결에 보일 만큼. 2분 */
const SHOWN = 1200
/** 알림이 이만큼 끊기면 시계를 세운다 */
const PATIENCE = 2000

/** 녹음한 시간(ms). 알림 사이는 이 창의 시계로 잇는다 */
export function elapsed(): number {
  const on = useVoice.getState().live?.phase === 'live'
  return beat.now + (on ? Math.min(PATIENCE, performance.now() - beat.at) : 0)
}
function pulse(p: VoicePulse): void {
  Object.assign(beat, { now: p.now, bytes: p.bytes, at: performance.now() })
  beat.recent.push(...p.levels)
  if (beat.recent.length > SHOWN * 1.5) beat.recent.splice(0, beat.recent.length - SHOWN)
}
function put(live: VoiceLive | null): void {
  const was = useVoice.getState().live
  if (!live || live.id !== was?.id) Object.assign(beat, { now: 0, bytes: 0, recent: [], at: performance.now() })
  // 멈춘 동안 흐른 시간을 세지 않는다
  if (live?.phase !== was?.phase) beat.at = performance.now()
  useVoice.setState((x) => ({ live, asking: x.asking && live?.phase === 'ask' }))
}
const open = (id: string): void => useUi.getState().openEntry(id)
/** main: 주 창이다. 그 기록을 연 창이 없어도 알린다 */
function kept(k: VoiceKept, main: boolean): void {
  const { push } = useToasts.getState()
  if (k.where === 'media') {
    const action = k.file === null ? undefined : { label: tr('폴더에서 보기'), run: () => void api.voice.revealLeft(k.file!).catch(toastError) }
    if (main) push({ kind: 'error', message: k.duration ? tr('{length}짜리 녹음을 기록에 붙이지 못해 앱의 데이터 폴더에 남겼습니다.', { length: voiceLong(k.duration) }) : tr('녹음을 기록에 붙이지 못해 앱의 데이터 폴더에 남겼습니다.'), action }, 0)
    return
  }
  const { entryId } = k
  if (entryId === null) return
  const here = currentEntryId() === entryId
  if (k.rescued) useVoice.setState((x) => ({ rescued: { ...x.rescued, [entryId]: k.duration } }))
  // 그 기록의 띠가 알린다
  if ((k.rescued && here) || !(here || main)) return
  const length = voiceThat(Math.max(1000, k.duration))
  const said = k.rescued ? tr('앞서 끝맺지 못한 녹음({length})을 기록에 붙였습니다', { length: voiceLong(k.duration) })
    : here ? tr('녹음한 {length} 이 기록에 붙였습니다', { length }) : tr('녹음한 {length} 기록에 붙였습니다', { length })
  push({ kind: 'success', message: sentences(k.why, said), action: here ? undefined : { label: tr('기록 열기'), run: () => open(entryId) } }, k.why || !here ? 12_000 : undefined)
}
/** 띠의 코드. 녹음이 있는 기록을 열거나 받아쓰기를 마쳤을 때 읽는다 */
export const deck = () => import('./Deck')
export function useVoiceFeed(main: boolean): void {
  useEffect(() => {
    const offs = [
      api.on('voice:live', put), api.on('voice:pulse', pulse), api.on('voice:saving', (saving) => useVoice.setState({ saving })),
      api.on('voice:ask', () => useVoice.setState({ asking: true })), api.on('voice:kept', (k) => kept(k, main)),
      api.on('voice:heard', (x) => void deck().then((m) => m.done(x)))
    ]
    // 녹음하는 중에 새로 뜬 창이다. 하지 않을 때는 녹음의 코드를 읽지 않게 적힌 것부터 본다
    const ask = async (): Promise<void> => {
      const x = (await api.settings.all())[OPEN_VOICE] ? await api.voice.live() : null
      if (!x) return put(null)
      put(x.live)
      beat.recent = []
      pulse(x.pulse)
    }
    void ask().catch(() => {})
    return () => { for (const off of offs) off() }
  }, [main])
}
/** 이 기록에 녹음이 있는지 */
export const useHasVoice = (entryId: string): boolean => useQuery({ queryKey: ['attachments', 'voice', entryId], queryFn: () => api.entries.hasVoice(entryId) }).data ?? false
