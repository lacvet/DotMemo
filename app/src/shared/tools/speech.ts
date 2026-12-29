/**
 * 회의 녹음 받아쓰기: 화면과 안쪽이 함께 쓰는 이름 (계획 Docs/20261226_v5.27.0_Plan.md).
 * 화면에 보이는 말은 여기 두지 않는다. 첫 화면이 읽지 않게 화면 쪽 파일에 둔다.
 */

import type { Lang } from '../i18n/langs'

/** 받아쓰기 파일(모델). 정해진 해시의 파일만 받는다 */
export const SPEECH_MODEL = {
  file: 'cohere-transcribe-2-nano-q8_0.gguf',
  size: 504_498_240,
  sha256: '190d17c4cc5eb57cea55d4b8dae41ec1c033c6f7e8a7bd1efcd526d0cc4e9037',
  /** .vtt의 model: 줄 */
  label: 'cohere-transcribe-2-nano-q8_0 190d17c4',
  /** 엔진에 넘기는 종류. 'cohere'는 열리지만 텐서가 모자란다 */
  backend: 'cohere_v2'
} as const

/** 받아쓰는 말. 모델은 열네 언어를 알지만 화면의 언어와 같은 다섯만 확인했다 */
export type SpeechLang = 'ko' | 'en' | 'ja' | 'zh' | 'vi'
/** 먼저 해 볼 말은 화면의 언어다. 실제로 다른 말이면 엔진이 글을 보고 바꾼다(main/speech/heard-in.ts) */
export const speechLang = (lang: Lang): SpeechLang => (lang === 'zh-Hans' ? 'zh' : lang)

/** 녹음 하나의 받아쓰기: 전 / 하는 중 / 기다림 / 멈춤 / 다 됨 / 실패 */
export type SpeechState = 'idle' | 'running' | 'waiting' | 'paused' | 'done' | 'failed'
/** 화면·소리를 담거나 영상을 만드는 일: 회의 녹음 / 화면 녹화 / 영상 내보내기 */
export type Capturing = 'voice' | 'screen' | 'video'
/** 기다리는 까닭: 앞의 녹음 / 배터리 / 남은 메모리 / 위의 셋 */
export type SpeechWait = 'queue' | 'battery' | 'memory' | Capturing
/**
 * 실패한 까닭: 엔진이 켜지지 않음 / 2GB를 거절당함 / 다시 켠 뒤에도 거절(이 컴퓨터에서는 못 씀) /
 * 받아쓰기 파일이 없거나 바뀜 / 세 조각이 잇달아 실패해 멈춤
 */
export type SpeechFail = 'engine' | 'memory' | 'unsupported' | 'model' | 'gave-up'
/** 받아쓰기 파일을 받지 못한 까닭: 크기가 다름 / 해시가 다름 / 자리가 모자람 / 고른 파일을 읽지 못함 / 두지 못함 */
export type SpeechModelFail = 'size' | 'hash' | 'space' | 'read' | 'write'
/** 받아쓰기 파일의 지금 */
export interface SpeechModel {
  /** 회사 정책이 받아쓰기를 껐다. 단추와 파일 고르기를 보이지 않는다 */
  off: boolean
  /** 골라 둔 파일이 있다 */
  ready: boolean
  /** 정해진 파일의 크기(바이트) */
  size: number
  /** 복사하는 중이면 복사한 바이트, 아니면 null */
  copied: number | null
  /** 마지막으로 고른 것을 받지 못한 까닭 */
  fail: SpeechModelFail | null
  /** 크기가 다르면 고른 파일의 크기, 자리가 모자라면 남은 자리(바이트) */
  got?: number
}
/** 받아쓰기를 맡긴 녹음 하나의 지금. 화면에 알린다. 글과 제목은 담지 않는다 */
export interface SpeechJob {
  voice: string
  entry: string
  state: SpeechState
  wait: SpeechWait | null
  fail: SpeechFail | null
  /** 받아쓰기 파일을 확인하며 엔진을 여는 중 */
  checking: boolean
  /** 받아쓴 데까지와 녹음의 길이(초) */
  at: number
  total: number
  /** 남은 시간(초, 5분 단위). 아직 모르면 null */
  left: number | null
  /** '지금 빨리'를 눌렀다 */
  rush: boolean
  /** 실패했을 때 엔진이 낸 말. ‘내용 복사’에 넣는다 */
  detail: string
}
export interface Hearing {
  /** 맡긴 차례 */
  jobs: SpeechJob[]
  /** 다시 켠 뒤에도 메모리를 얻지 못해 이 컴퓨터에서는 쓰지 않는다 */
  unsupported: boolean
}
/** 시작 · 멈추기 · 이어서 · 그만두기 · 빨리 · 천천히 · 처음부터 다시 · 다시 해 보기 */
export type HearOrder = 'start' | 'pause' | 'resume' | 'cancel' | 'rush' | 'ease' | 'again' | 'retry'
/** 받아쓴 글 속의 빈 곳: 조용한 구간 / 받아쓰지 못한 구간 */
export type SpeechGap = 'quiet' | 'unheard'

/** 엔진이 돌려주는 낱말. 시각은 초 */
export interface Word {
  start: number
  end: number
  text: string
}

/** 화면 시험의 받아쓰기 파일. 이 글 그대로를 파일로 만들면 확인을 지난다. 설치한 앱은 받지 않는다 */
export const PRETEND_MODEL = { ...SPEECH_MODEL, size: 24, sha256: '40809a3c6eb66b6ee69251d14b1890a571844a8e9971d5b00b401db9d0f88f04' }
export const PRETEND_MODEL_TEXT = 'S-Notion pretend model.\n' // 예전 이름. 위의 크기와 해시가 이 글의 것이다
