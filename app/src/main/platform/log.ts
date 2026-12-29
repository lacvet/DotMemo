import { app } from 'electron'
import { appendFileSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { AppStatus } from '../../shared/types'
import { parseErrors } from './status'

const MAX = 1_000_000
export function logDir(): string {
  const dir = join(app.getPath('userData'), 'logs')
  mkdirSync(dir, { recursive: true })
  return dir
}
/** 오류를 콘솔과 <userData>/logs/error.log에 남긴다. 기록 내용은 적지 않는다 */
export function logError(where: string, e: unknown): void {
  console.error(`[${where}]`, e)
  try {
    const file = join(logDir(), 'error.log')
    if ((statSync(file, { throwIfNoEntry: false })?.size ?? 0) > MAX) renameSync(file, `${file}.1`)
    appendFileSync(file, `${new Date().toISOString()} [${where}] ${e instanceof Error ? (e.stack ?? e.message) : String(e)}\n`)
  } catch {
    // 로그를 남기지 못해도 앱은 계속 동작해야 한다
  }
}
export function recentErrors(): AppStatus['errors'] {
  try {
    return parseErrors(readFileSync(join(logDir(), 'error.log'), 'utf8').slice(-200_000))
  } catch {
    return [] // 아직 오류가 없다
  }
}
