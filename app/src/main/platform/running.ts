/**
 * 무설치 앱은 새 파일을 받아 켜도, 예전 것이 트레이에 남아 있으면 예전 창이 앞에 나온다. 그 이유를 알린다. Electron에 의존하지 않는다.
 * 방금 켠 쪽이 버전을 넘기고 켜져 있는 쪽이 견주어 알린다. 5.12.1까지는 견주지 못하므로, 켜져 있는 쪽이 버전을 적어 두지 않았으면 방금 켠 쪽이 알린다.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tr } from '../../shared/i18n'

const file = (profileDir: string): string => join(profileDir, 'running.json')
function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/** 끝낼 때 지우지 않는다. 지운 뒤 프로세스가 사라지기 전에 다시 켜면 예전 버전으로 보인다. 끝난 프로세스의 것은 보지 않는다 */
export function noteRunning(profileDir: string, version: string, pid = process.pid): void {
  try {
    mkdirSync(profileDir, { recursive: true })
    writeFileSync(file(profileDir), JSON.stringify({ version, pid }))
  } catch {
    /* 적지 못해도 앱은 켠다 */
  }
}
/** 켜져 있는 것의 버전. 적어 두지 않는 5.12.1까지는 null */
export function runningVersion(profileDir: string): string | null {
  try {
    const v = JSON.parse(readFileSync(file(profileDir), 'utf8')) as { version?: unknown; pid?: unknown }
    return typeof v.version === 'string' && typeof v.pid === 'number' && isAlive(v.pid) ? v.version : null
  } catch {
    return null // 없거나 깨진 파일
  }
}
/** open: 켜져 있는 버전, started: 방금 켠 버전 */
export function versionNotice(open: string | null, started: string, platform = process.platform): { message: string; detail: string } {
  const how = platform === 'darwin'
    ? tr('메뉴 막대의 ‘DotMemo 종료’로 끝내세요.')
    : tr('창을 닫아도 작업 표시줄 오른쪽에 아이콘이 남아 있을 수 있습니다. 아이콘을 오른쪽 단추로 눌러 ‘종료’를 고르세요.')
  return {
    message: tr('다른 버전의 DotMemo가 켜져 있습니다'),
    detail: `${open
      ? tr('지금 켜져 있는 것은 {open} 버전입니다. 방금 켠 {started} 버전을 쓰려면 켜져 있는 것을 끝낸 뒤 다시 켜세요.', { open, started })
      : tr('지금 켜져 있는 것은 예전 버전입니다. 방금 켠 {started} 버전을 쓰려면 켜져 있는 것을 끝낸 뒤 다시 켜세요.', { started })}\n\n${how}`
  }
}
