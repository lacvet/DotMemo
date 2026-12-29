/** 클립보드 모음의 서비스가 쓰는 것. 창, 클립보드, 암호, 시계를 바꿔 끼운다 */
import type { ClipOut, ClipSource } from '../../../shared/tools/clips'
import type { ToolHost } from '../common/host'
import type { Rule } from './gate'
import type { Records } from './outbox'
import type { Panel } from './panel'
import type { KeyGuard } from './vault'
import type { Notices } from './watch'

export interface Settings {
  get(key: string, fallback?: string): string | undefined
  setMany(v: Record<string, string>): void
}
export interface ServiceParts {
  host: Pick<ToolHost, 'isLocked' | 'isQuitting' | 'isOff' | 'holdKey' | 'letKey'> & { core: { settings: Settings } }
  dir: () => string
  /** 알림 하나에 하나씩 */
  source: () => ClipSource
  write: (out: ClipOut) => Promise<void>
  guard: KeyGuard
  notices: Notices
  panel: Panel
  now: () => number
  /** 기록으로 보낼 때 */
  records: Records
  /** 켤 때의 회사 정책 읽기. 다 읽어야 company가 맞다 */
  policyRead: () => Promise<unknown>
  /** 회사 정책 파일이 끈 것 */
  company: () => Rule
  /** 윈도우의 그룹 정책이 끈 것 */
  windows: () => Promise<Rule>
  /** 맥. 읽지 못하면 붙여넣기 권한이 막힌 것으로 본다 */
  mac: boolean
  /** 운영체제의 붙여넣기 권한 화면 */
  openPaste: () => void
  /** 설정의 클립보드 모음. 단축키도 여기서 정한다 */
  showKeys: () => void
  /** 사내 모드 설정 */
  showCompany: () => void
  /** 알림 뒤 기다리는 시간. 그사이 또 바뀌면 다시 기다린다 */
  delay: number
  /** 켜 둔 앱을 시작할 때 숨은 창을 띄우기까지 */
  startDelay: number
}
