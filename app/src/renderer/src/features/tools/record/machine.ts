/**
 * 녹화의 상태표. 화면, 파일, 시각을 모른다. 할 일은 이름만 적고 실제 동작은 Session이 끼운다.
 * 지킬 것: 찍기 시작한 뒤에는 저장하거나(done), 파일을 디스크에 남긴 채 까닭을 알리는(trouble) 길만 있다. 녹화를 버리는 길은 여기에 없다.
 */
import { assign, setup } from 'xstate'

export type RecordEvent =
  | { type: 'START' } | { type: 'READY' } | { type: 'CANCEL' } | { type: 'PAUSE' } | { type: 'RESUME' } | { type: 'STOP' }
  /** 화면이나 창을 더 읽을 수 없다. 창을 닫았거나 모니터를 뺐다 */
  | { type: 'SOURCE_LOST'; why: string }
  /** 소리만 끊겼다. 소리 없이 이어 간다 */
  | { type: 'SOUND_LOST'; why: string }
  | { type: 'DISK_LOW'; why: string }
  /** 파일을 쓰지 못했거나 인코더가 멈췄다 */
  | { type: 'BROKEN'; why: string }
  | { type: 'SAVED' } | { type: 'FAILED'; why: string }
  /** 끝내지 못한 녹화를 이어서 마무리한다 */
  | { type: 'RECOVER' }
  /** 앞서 만든 영상을 다시 연다 */
  | { type: 'OPENED' }

export interface RecordContext {
  /** 스스로 끝났거나 실패한 까닭 */
  why: string | null
  /** 세는 중이면 남은 초 */
  left: number
  /** 디스크에 쓴 녹화가 있다 */
  written: boolean
}
export const SECONDS = 3
const TICK = 1000

const base = setup({
  types: { context: {} as RecordContext, events: {} as RecordEvent },
  actions: {
    /** 화면과 마이크를 연다. 되면 READY, 안 되면 FAILED를 보낸다 */
    open: () => {},
    /** 연 것을 닫는다. 쓴 것이 없을 때만 부른다 */
    release: () => {},
    begin: () => {},
    pause: () => {},
    resume: () => {},
    /** 파일을 끝맺는다. SAVED나 FAILED를 보낸다 */
    finish: () => {},
    why: assign({ why: ({ event }) => ('why' in event ? event.why : null) })
  },
  // Session이 끼운다
  guards: { wait: () => true, last: ({ context }) => context.left <= 1 }
})
/** 찍는 중과 멈춘 중에 끝나는 길. 어느 쪽이든 마무리로 간다 */
const END = {
  STOP: 'finishing', SOURCE_LOST: { target: 'finishing', actions: 'why' }, DISK_LOW: { target: 'finishing', actions: 'why' },
  BROKEN: { target: 'finishing', actions: 'why' },
  SOUND_LOST: { actions: 'why' }
} as const

export const recordMachine = base.createMachine({
  id: 'record',
  initial: 'pick',
  context: { why: null, left: SECONDS, written: false },
  states: {
    pick: {
      on: {
        START: 'opening', RECOVER: { target: 'finishing', actions: assign({ written: true }) }, OPENED: 'done', FAILED: { target: 'trouble', actions: 'why' }
      }
    },
    opening: {
      entry: ['open', assign({ why: null, left: SECONDS, written: false })],
      on: {
        READY: [{ guard: 'wait', target: 'count' }, { target: 'live', actions: 'begin' }],
        CANCEL: { target: 'pick', actions: 'release' },
        FAILED: { target: 'trouble', actions: ['release', 'why'] },
        SOURCE_LOST: { target: 'trouble', actions: ['release', 'why'] }
      }
    },
    count: {
      after: {
        [TICK]: [
          { guard: 'last', target: 'live', actions: 'begin' },
          { target: 'count', reenter: true, actions: assign({ left: ({ context }) => context.left - 1 }) }
        ]
      },
      on: {
        CANCEL: { target: 'pick', actions: 'release' },
        SOURCE_LOST: { target: 'trouble', actions: ['release', 'why'] },
        SOUND_LOST: { actions: 'why' },
        BROKEN: { target: 'trouble', actions: ['release', 'why'] }
      }
    },
    live: { entry: assign({ written: true }), on: { PAUSE: { target: 'paused', actions: 'pause' }, ...END } },
    paused: { on: { RESUME: { target: 'live', actions: 'resume' }, ...END } },
    finishing: {
      entry: 'finish',
      on: { SAVED: 'done', FAILED: { target: 'trouble', actions: 'why' } }
    },
    done: {},
    // 녹화 파일이 남아 있으면 다시 마무리할 수 있다. 새로 찍을 때는 창을 새로 연다
    trouble: { on: { RECOVER: { guard: ({ context }) => context.written, target: 'finishing' } } }
  }
})
