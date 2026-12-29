/** 예전 이름으로 쓰던 컴퓨터를 그대로 이어받는 일. 자료 폴더는 이름과 상관없이 그대로다 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { APP_NAME, OLD_NAME } from '../../shared/app-name'

/**
 * 맥은 앱의 이름으로 열쇠고리에 암호를 둔다. 예전 이름으로 쓰던 컴퓨터에서 이름이 바뀌면 클립보드 모음과 AI 서버의 열쇠를 풀지 못한다.
 * 그래서 이 프로필이 처음 쓴 이름을 적어 두고 열쇠고리에는 늘 그 이름을 쓴다.
 */
export function keychainName(profile: string): string {
  const file = join(profile, 'first-name')
  try {
    const name = readFileSync(file, 'utf8').trim()
    if (name) return name
  } catch { /* 아직 적지 않았다 */ }
  // Local State는 Chromium이 처음 켜질 때 만든다. 이름을 적기 전에 있었다면 예전 이름으로 쓰던 것이다
  const name = existsSync(join(profile, 'Local State')) ? OLD_NAME : APP_NAME
  try {
    mkdirSync(profile, { recursive: true })
    writeFileSync(file, name)
  } catch { /* 다음에 켤 때 다시 정한다 */ }
  return name
}

/** 앱의 이름을 붙인 폴더. 예전 이름의 폴더를 쓰고 있었으면 파일이 두 곳으로 갈리지 않게 그것을 이어 쓴다 */
export function namedDir(parent: string, exists: (p: string) => boolean = existsSync): string {
  const [now, old] = [join(parent, APP_NAME), join(parent, OLD_NAME)]
  return !exists(now) && exists(old) ? old : now
}
