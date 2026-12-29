/**
 * 윈도우의 그룹 정책 '클립보드 기록 허용'. reg.exe로 읽기만 한다.
 * 값이 0이면 'off', reg.exe를 쓰지 못해 확인할 수 없으면 'unread', 그 밖에는 null이다
 */
import { execFile } from 'node:child_process'
import { join } from 'node:path'

export type Run = (args: string[]) => Promise<{ code: number; out: string }>
const KEY = 'HKLM\\Software\\Policies\\Microsoft\\Windows\\System'
const VALUE = 'AllowClipboardHistory'
// 어느 윈도우에나 있는 값. 이것도 읽지 못하면 값이 없는 것이 아니라 reg.exe를 쓰지 못하는 것이다
const ALWAYS = ['query', 'HKLM\\Software\\Microsoft\\Windows NT\\CurrentVersion', '/v', 'CurrentBuild']

const reg: Run = (args) => new Promise((done) => {
  const exe = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'reg.exe')
  execFile(exe, args, { windowsHide: true, timeout: 5000 }, (error, out) => {
    done({ code: !error ? 0 : typeof error.code === 'number' ? error.code : -1, out: String(out) })
  })
})

export async function clipboardHistory(run: Run = reg): Promise<'off' | 'unread' | null> {
  const ask = (args: string[]): ReturnType<Run> => run(args).catch(() => ({ code: -1, out: '' }))
  const sure = await ask(ALWAYS)
  if (sure.code !== 0 || !/CurrentBuild\s+REG_SZ/.test(sure.out)) return 'unread'
  const { code, out } = await ask(['query', KEY, '/v', VALUE])
  // reg.exe는 값이 없으면 1로 끝난다. 오류의 글은 윈도우의 언어마다 달라 읽지 않는다
  if (code === 1) return null
  const found = code === 0 ? new RegExp(`${VALUE}\\s+REG_DWORD\\s+0x([0-9a-f]+)`, 'i').exec(out) : null
  if (!found) return 'unread'
  return Number.parseInt(found[1]!, 16) === 0 ? 'off' : null
}
