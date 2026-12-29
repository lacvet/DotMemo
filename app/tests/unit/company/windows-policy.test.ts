/** 윈도우의 그룹 정책 읽기: 가짜 reg.exe 출력으로 확인한다. 진짜 reg.exe는 부르지 않는다 */
import { describe, expect, it } from 'vitest'
import { clipboardHistory, type Run } from '../../../src/main/company/windows-policy'

const build = 'HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows NT\\CurrentVersion\r\n    CurrentBuild    REG_SZ    26100\r\n\r\n'
const value = (hex: string): string => `\r\nHKEY_LOCAL_MACHINE\\Software\\Policies\\Microsoft\\Windows\\System\r\n    AllowClipboardHistory    REG_DWORD    ${hex}\r\n\r\n`
/** 첫 물음(늘 있는 값)과 둘째 물음(정책)의 답 */
const reg = (first: { code: number; out: string }, second = { code: 1, out: '' }): { run: Run; asked: string[][] } => {
  const asked: string[][] = []
  return { asked, run: async (args) => { asked.push(args); return asked.length === 1 ? first : second } }
}
const ok = { code: 0, out: build }

describe('윈도우의 클립보드 기록 정책', () => {
  it.each([
    ['0이면 꺼져 있다', { code: 0, out: value('0x0') }, 'off'],
    ['1이면 쓸 수 있다', { code: 0, out: value('0x1') }, null],
    ['값이 없으면 쓸 수 있다', { code: 1, out: '' }, null],
    ['다른 언어의 윈도우가 오류를 다르게 적어도 값이 없는 것이다', { code: 1, out: '오류: 지정한 레지스트리 키 또는 값을 찾지 못했습니다.\r\n' }, null],
    ['알 수 없는 끝남은 확인하지 못한 것이다', { code: 5, out: '' }, 'unread'],
    ['값은 있는데 읽을 수 없는 모양이면 확인하지 못한 것이다', { code: 0, out: 'HKEY_LOCAL_MACHINE\\x\r\n    AllowClipboardHistory    REG_BINARY    00\r\n' }, 'unread']
  ])('%s', async (_name, second, want) => {
    expect(await clipboardHistory(reg(ok, second).run)).toBe(want)
  })

  it('늘 있는 값도 읽지 못하면 reg.exe를 쓰지 못하는 것이다. 값이 없다고 보지 않는다', async () => {
    const blocked = reg({ code: 1, out: 'ERROR: Registry editing has been disabled by your administrator.\r\n' })
    expect(await clipboardHistory(blocked.run)).toBe('unread')
    expect(blocked.asked).toHaveLength(1)
    expect(await clipboardHistory(reg({ code: 0, out: '' }).run)).toBe('unread')
    expect(await clipboardHistory(async () => { throw new Error('spawn EPERM') })).toBe('unread')
  })

  it('읽기만 한다', async () => {
    const { run, asked } = reg(ok)
    await clipboardHistory(run)
    expect(asked.map((a) => a[0])).toEqual(['query', 'query'])
    expect(asked[1]).toEqual(['query', 'HKLM\\Software\\Policies\\Microsoft\\Windows\\System', '/v', 'AllowClipboardHistory'])
  })
})
