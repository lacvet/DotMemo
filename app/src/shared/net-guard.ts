/** 연결 막기가 남기는 기록과 점검 결과. 주 프로세스, 작업 스레드, 화면이 함께 쓴다 */
import type { Msg } from './i18n'
import { tr, trLater } from './i18n'

/** web: 화면의 웹 요청 · tcp, udp, dns: 앱 본체와 작업 스레드 · engine: 받아쓰기 엔진이 부른 것(system, fetch, require) */
export type Way = 'web' | 'tcp' | 'udp' | 'dns' | 'engine'
/** 막은 연결 한 건. 주소의 경로와 물음표 뒤는 개인정보가 들어 있을 수 있어 남기지 않는다 */
export interface Attempt {
  way: Way
  host: string
  port: number | null
  /** 작업 스레드에서 막았다 */
  worker?: boolean
}
export interface BlockedEntry extends Attempt {
  at: string
}

/** 점검에 쓰는 주소. 문서용으로 비워 둔 것이라(RFC 5737, RFC 6761) 막지 못했어도 아무 데도 닿지 않는다 */
export const PROBE_IP = '192.0.2.1'
export const PROBE_NAME = 'snotion-check.invalid'

export const WAY_LABEL: Record<Way, Msg> = { web: trLater('화면의 웹 요청'), tcp: trLater('앱 본체의 연결(TCP)'), udp: trLater('앱 본체의 연결(UDP)'), dns: trLater('이름 찾기(DNS)'), engine: trLater('받아쓰기 엔진') }
/** 막은 연결 하나를 한 줄로 */
export const blockedLine = (b: BlockedEntry): string =>
  `${tr(WAY_LABEL[b.way])}${b.worker ? tr(', 작업 스레드') : ''} → ${b.host || tr('알 수 없음')}${b.port ? `:${b.port}` : ''}`
