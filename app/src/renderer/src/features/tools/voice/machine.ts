/**
 * 녹음하는 창의 상태표. 소리도 파일도 모른다. 할 일은 이름만 적고 실제 동작은 Session이 끼운다.
 * 지킬 것: 쓰기 시작한 뒤에는 마무리로 가는 길만 있다. 녹음을 버리는 길은 여기에 없다.
 */
import { assign, setup } from 'xstate'

export type VoiceEvent =
  | { type: 'OPEN' }
  /** 앞서 끝맺지 못한 것을 마무리한다 */
  | { type: 'RECOVER' }
  | { type: 'READY' } | { type: 'BEGIN' } | { type: 'STARTED' } | { type: 'PAUSE' } | { type: 'RESUME' } | { type: 'STOP' }
  /** 이어 가지만 알릴 것이 있다. 마이크가 빠졌거나 바뀌었다 */
  | { type: 'NOTE'; why: string | null }
  | { type: 'BROKEN'; why: string }
  | { type: 'FAILED'; why: string }

const base = setup({
  types: { context: {} as { why: string | null }, events: {} as VoiceEvent },
  actions: {
    /** 마이크를 연다. READY나 FAILED를 보낸다 */
    open: () => {},
    /** 파일을 만들어 쓰기 시작한다. STARTED나 FAILED를 보낸다 */
    begin: () => {},
    pause: () => {},
    resume: () => {},
    /** 끝맺고 첨부로 넘긴다. 다 되면 앱이 창을 닫는다 */
    finish: () => {},
    release: () => {},
    why: assign({ why: ({ event }) => ('why' in event ? event.why : null) }),
    calm: assign({ why: null })
  },
  // Session이 끼운다
  guards: { first: () => true }
})
const END = { STOP: 'finishing', BROKEN: { target: 'finishing', actions: 'why' }, NOTE: { actions: 'why' } } as const
const FAIL = { FAILED: { target: 'trouble', actions: ['release', 'why'] } } as const

export const voiceMachine = base.createMachine({
  id: 'voice',
  initial: 'idle',
  context: { why: null },
  states: {
    idle: { on: { OPEN: 'opening', RECOVER: 'finishing' } },
    opening: { entry: 'open', on: { READY: [{ guard: 'first', target: 'ask' }, { target: 'starting' }], ...FAIL } },
    ask: { on: { BEGIN: 'starting', NOTE: { actions: 'why' }, ...FAIL } },
    starting: { entry: ['calm', 'begin'], on: { STARTED: 'live', ...FAIL } },
    live: { on: { PAUSE: { target: 'paused', actions: 'pause' }, ...END } },
    paused: { on: { RESUME: { target: 'live', actions: ['resume', 'calm'] }, ...END } },
    finishing: { entry: 'finish', on: { FAILED: { target: 'trouble', actions: 'why' } } },
    trouble: {}
  }
})
