/** 이 PC가 화면을 어떻게 그리는지 */
import { app } from 'electron'
import { existsSync } from 'node:fs'
import { rm, writeFile } from 'node:fs/promises'
import { cpus, release, totalmem } from 'node:os'
import { join } from 'node:path'
import { logError } from './log'

/** GPU 없이 CPU로 그린다. 원격 데스크톱, 가상 PC, 그래픽 드라이버가 막힌 PC가 그렇다. 화면 전체가 움직이는 모습이 무겁다 */
export const softRendering = (status: { gpu_compositing?: string } = app.getGPUFeatureStatus()): boolean => /^(disabled|unavailable)/.test(status.gpu_compositing ?? '')

const mark = (): string => join(app.getPath('userData'), 'draws-with-cpu')
/**
 * CPU로 그리는 PC에서는 운영체제가 '동작 줄이기'를 켠 것처럼 돈다. 설정의 '움직임'이 '기본'이면 옅어짐만 남는다.
 * 이 값은 앱이 준비되기 전에만 정할 수 있고 그리는 방법은 켠 뒤에야 알 수 있어, 지난번에 본 것을 따른다
 */
export function calmIfSoft(): void {
  if (existsSync(mark())) app.commandLine.appendSwitch('force-prefers-reduced-motion')
}
export function rememberRendering(): void {
  const work = softRendering() ? writeFile(mark(), '') : rm(mark(), { force: true })
  work.catch((e: unknown) => logError('rendering', e))
}

/** 느린 까닭을 찾을 때 보는 값. 사용자와 컴퓨터의 이름은 넣지 않는다 */
export function aboutPc(): string {
  const cpu = cpus()
  return `${app.getVersion()} ${process.platform} ${release()} | ${cpu[0]?.model.trim() ?? '?'} ${cpu.length}개 | 메모리 ${Math.round(totalmem() / 2 ** 30)}GB | 그리기 ${softRendering() ? 'CPU' : 'GPU'}`
}
