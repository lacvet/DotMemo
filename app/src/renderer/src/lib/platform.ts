/** 앱과 이 컴퓨터의 정보. 설정을 바꾸면 달라지는 것(전역 단축키의 오류 등)이 있어 저장할 때 다시 읽는다 */
import { useQuery } from '@tanstack/react-query'
import type { PlatformInfo } from '../../../main/platform/info'
import type { SettingKey } from '../../../shared/settings'
import { api } from './api'
import { queryClient } from './queries'

export const usePlatformInfo = (): PlatformInfo | undefined => useQuery({ queryKey: ['appInfo'], queryFn: () => api.app.info() as Promise<PlatformInfo> }).data
/** 설정을 바로 저장한다. 메인이 거부하면(단축키 충돌 등) 이유를 던진다 */
export async function saveSetting(key: SettingKey, value: string): Promise<void> {
  await api.settings.set(key, value)
  await queryClient.invalidateQueries({ queryKey: ['appInfo'] })
}
