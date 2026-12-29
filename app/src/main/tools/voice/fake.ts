/** 시험용. 진짜 마이크를 열지 않고, 컴퓨터를 깨워 두지 않으며, 앞에 있는 창을 시험이 정한다. SNOTION_E2E=1일 때만 쓴다 */
import { uptime } from 'node:os'
import { app, type Rectangle, screen } from 'electron'
import type { AudioPort } from '../../speech/feed'
import { fakeEngine, SpeechError } from '../common/speech/engine'
import type { VoiceAdapter } from './adapter'
import { channelTo, type EarAdapter } from './ear'

export interface FakeVoice {
  /** 권한 창에서 허락할지 */
  allow: boolean
  /** 앱의 창이 앞에 있다 */
  front: boolean
  awake: boolean
  settings: number
  /** 남은 자리(바이트). null이면 진짜 값 */
  room: number | null
  /** 받아쓰기 파일을 고르는 창에서 고를 파일. null이면 닫는다 */
  model: string | null
  /** 받아쓰기의 가짜 엔진. ms: 조각마다 걸리는 시간 · free: 남은 메모리 · fail: 열지 못할 까닭 */
  hear: { ms: number; battery: boolean; free: number; fail: 'memory' | 'engine' | null; opened: number; lines: string[] }
  /** 시험이 부른다 */
  sleep(): void
  wake(): void
  look(): void
}
export function fake(): VoiceAdapter & { room(): number | null; ear: EarAdapter } {
  const place = globalThis as { __snotionVoice?: Partial<FakeVoice> }
  const heard: Record<'sleep' | 'wake' | 'look', (() => void)[]> = { sleep: [], wake: [], look: [] }
  const call = (what: keyof typeof heard) => (): void => { for (const f of heard[what]) f() }
  const s: FakeVoice = { allow: true, front: true, awake: false, settings: 0, room: null, model: null, hear: { ms: 50, battery: false, free: 8 * 1024 ** 3, fail: null, opened: 0, lines: [] }, ...place.__snotionVoice, sleep: call('sleep'), wake: call('wake'), look: call('look') }
  place.__snotionVoice = s
  return {
    // 가짜 마이크를 끼운 시험에서만 연다. 진짜 마이크는 켜지지 않는다
    askMic: async () => s.allow && app.commandLine.hasSwitch('use-fake-device-for-media-stream'),
    async openSettings() { s.settings++ },
    front: () => s.front,
    onFront: (fn) => void heard.look.push(fn),
    onSleep: (fn) => void heard.sleep.push(fn),
    onWake: (fn) => void heard.wake.push(fn),
    keepAwake(on) { s.awake = on },
    area(): Rectangle {
      const at = process.env['SNOTION_TEST_SCREEN']?.split(',').map(Number)
      return (at ? screen.getDisplayNearestPoint({ x: at[0]!, y: at[1]! }) : screen.getPrimaryDisplay()).workArea
    },
    room: () => s.room,
    pickModel: async () => s.model,
    ear: {
      engine: () => fakeEngine(
        // 적은 줄에 줄바꿈이 있으면 한 조각에서 여러 줄이 나온 것으로 친다. 설명서가 짧은 녹음으로 여러 줄을 보이는 데 쓴다
        async (_pcm, at) => (await new Promise((r) => setTimeout(r, s.hear.ms)),
          (s.hear.lines[at] ?? `piece ${at + 1}.`).split('\n').map((text, i) => ({ start: i + 1, end: i + 2, text }))),
        async () => {
          if (s.hear.fail) throw new SpeechError(s.hear.fail, 'fake')
          s.hear.opened++
        }
      ),
      channel: (win) => channelTo(win) as unknown as AudioPort,
      condition: () => ({ battery: s.hear.battery, idleSeconds: 0, free: s.hear.free, cpus: 8 }),
      focused: () => true,
      booted: () => Date.now() - uptime() * 1000,
      onPower: () => {}
    }
  }
}
