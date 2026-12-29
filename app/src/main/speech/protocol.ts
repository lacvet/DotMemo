/** 주 프로세스, 받아쓰기 엔진 프로세스, 소리를 푸는 숨은 창이 주고받는 말 */
import type { Attempt } from '../../shared/net-guard'
import type { SpeechLang, Word } from '../../shared/tools/speech'

/** 켜지지 않음 / 2GB를 거절당함 / 받아쓰기 파일이 없거나 바뀜 */
export type EngineFail = 'engine' | 'memory' | 'model'

/** 주 프로세스 → 엔진. listen에는 조각이 올 통로를 함께 넘긴다 */
export type Request = { type: 'open'; model: string; threads: number; language: SpeechLang } | { type: 'listen' }

/** 엔진 → 주 프로세스. 시각은 녹음의 처음부터 초, words의 시각만 조각의 처음부터다 */
export type Reply =
  | { type: 'opened' }
  | { type: 'start'; from: number; to: number }
  | { type: 'words'; from: number; to: number; words: Word[]; quiet: boolean; took: number }
  | { type: 'end' }
  | { type: 'failed'; reason: EngineFail; detail: string }
  | { type: 'blocked'; attempt: Attempt }

/** 숨은 창 → 엔진. pcm이 null이면 조용한 조각이라 받아쓰지 않는다. 소리는 주 프로세스를 거치지 않는다 */
export type Feed = { type: 'piece'; from: number; to: number; pcm: Float32Array | null } | { type: 'end' }
/** 엔진 → 숨은 창: 받은 조각을 시작했다. 다음 것을 보내라 */
export type Fed = { type: 'next' }
