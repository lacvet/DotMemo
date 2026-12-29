import type { AppInfo, AppStatus, PlanAlert } from '../../shared/types'

/** app.info()가 추가로 돌려주는 값. 공통 타입(AppInfo)에 옮기면 이 파일은 필요 없다. */
export interface PlatformInfo extends AppInfo {
  /** 다른 앱에서도 듣는 단축키. 등록하지 못했으면 error에 까닭이 있다 */
  globalKeys: AppStatus['shortcuts']
  /** 운영체제에 실제로 등록된 상태 */
  launchAtLogin: boolean
  /** 시각이 지났고 아직 처리하지 않은 알림 id (이번 실행에서 울린 것) */
  pendingReminders: string[]
  /** 곧 시작한다고 알린 할 일과 회의 */
  pendingPlans: PlanAlert[]
  /** 첫 실행 안내·새로운 기능을 자동으로 띄울지. 자동 테스트에서는 끈다 */
  autoDialogs: boolean
  /** Apple 칩에서 Intel용 앱을 변환해 실행하고 있다. 켜는 데 오래 걸린다 */
  translated: boolean
  /** 데이터 폴더가 동기화·네트워크 폴더 안에 있으면 서비스 이름 */
  sharedFolder: string | null
}
/** changeDataDir/resetDataDir가 대상에 데이터가 있을 때 던지는 오류의 머리말. 뒤에 JSON(ExistingData)이 붙는다 */
export const EXISTING_DATA = 'EXISTING_DATA '
export interface ExistingData {
  dir: string
  entries: number
  updatedAt: string | null
}
/** use: 그 폴더의 데이터를 쓴다 · replace: 현재 데이터를 옮기고 그 폴더의 것은 따로 보관한다 */
export type DataDirMode = 'use' | 'replace'
/** changeDataDir가 동기화·네트워크 폴더를 받았을 때 던지는 오류의 머리말. 뒤에 JSON({ dir, service })이 붙는다 */
export const SHARED_FOLDER = 'SHARED_FOLDER '
