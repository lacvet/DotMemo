import { describe, expect, it } from 'vitest'
import type { Note } from '../../../src/main/platform/os'
import { installKind, Notifier, parseErrors } from '../../../src/main/platform/status'
import { type StatusInput, statusLines, statusText } from '../../../src/shared/status'

const SECRET = ['주간회의 비밀 안건', '김철수', '차세대 패널', 'honggildong', '/Users/honggildong/Documents/회사']
const log = [
  '2026-12-23T01:00:00.000Z [flush] 저장이 5초 안에 끝나지 않았습니다.',
  `2026-12-23T02:00:00.000Z [auto-backup] Error: ENOENT: no such file or directory, open '${SECRET[4]}/${SECRET[0]}.md'`,
  `    at Object.open (node:internal/fs/promises:600:20)`,
  `    at async BackupService.run (file:///Users/honggildong/Applications/DotMemo.app/Contents/Resources/app.asar/out/main/index.js:4120:11)`,
  `2026-12-23T03:00:00.000Z [uncaughtException] TypeError [ERR_INVALID_ARG_TYPE]: ${SECRET[0]}`,
  `${SECRET[1]}의 메모: ${SECRET[2]}`,
  `    at save (C:\\Users\\${SECRET[3]}\\AppData\\Local\\Programs\\DotMemo\\resources\\app.asar\\out\\main\\chunks\\pick-Ab1.js:77:9)`,
  `2026-12-23T04:00:00.000Z [sync] Error: ${SECRET[0]}: ${SECRET[4]}`,
  `    at ${SECRET[4]}/${SECRET[0]}`
].join('\n')
const input = (errors = parseErrors(log)): StatusInput => ({
  app: { version: '5.6.0', install: 'zip', os: 'Windows 11 10.0.26100 (x64)', translated: false, startupMs: 1234, shortcuts: [{ setting: 'v5_global_capture_shortcut', name: '빠른 메모', keys: 'Ctrl+Alt+N', error: null }], notification: { at: '2026-12-23T04:00:00.000Z', state: 'failed' }, startMenu: 'missing', errors },
  backup: { lastAt: '2026-12-23T00:00:00.000Z', lastKind: 'auto', failedAt: null, warning: null, second: { dir: SECRET[4]!, at: null, reason: SECRET[0]! } },
  sync: { status: 'error', lastAt: null, pending: 2, waiting: false, held: null, peers: [{ device: '0123456789ab', name: SECRET[1]!, platform: 'win32', at: '' }] },
  font: 'ok'
})

describe('상태 확인', () => {
  it('오류에서 때, 종류, 앱 안의 파일과 줄만 남긴다', () => {
    expect(parseErrors(log)).toEqual([
      { at: '2026-12-23T04:00:00.000Z', where: 'sync', kind: 'Error', places: [] },
      { at: '2026-12-23T03:00:00.000Z', where: 'uncaughtException', kind: 'TypeError ERR_INVALID_ARG_TYPE', places: ['main/chunks/pick-Ab1.js:77'] },
      { at: '2026-12-23T02:00:00.000Z', where: 'auto-backup', kind: 'Error ENOENT', places: ['main/index.js:4120'] },
      { at: '2026-12-23T01:00:00.000Z', where: 'flush', kind: '', places: [] }
    ])
    expect(parseErrors(Array.from({ length: 9 }, (_, i) => `2026-12-23T0${i}:00:00.000Z [x] Error: ${i}`).join('\n'))).toHaveLength(5)
    expect(parseErrors('')).toEqual([])
    // 잘린 첫 줄은 버린다
    expect(parseErrors(`${SECRET[0]}\n    at x (/a/out/main/index.js:1:1)`)).toEqual([])
  })
  it('복사한 글에 제목, 본문, 이름, 경로가 없다', () => {
    const text = statusText(input())
    for (const x of [...SECRET, 'Users', '회사', '/Documents']) expect(text).not.toContain(x)
    expect(text).toContain('앱: 5.6.0 · zip을 풀어서 실행')
    expect(text).toContain('켜는 데 걸린 시간: 1.2초')
    expect(text).toContain('마지막 알림: 실패')
    expect(text).toContain('두 컴퓨터 맞추기: 맞추지 못함 · 올릴 변경 2건 · 다른 컴퓨터 1대')
    expect(text).toContain('auto-backup · Error ENOENT · main/index.js:4120')
    expect(statusText(input([]))).toMatch(/최근 오류: 없음$/)
  })
  it('Apple 칩에서 Intel용 앱을 쓸 때만 맞는 파일을 알린다', () => {
    const x = input()
    expect(statusText(x)).not.toContain('arm64')
    expect(statusText({ ...x, app: { ...x.app, translated: true } })).toContain('맞지 않는 파일: 이 컴퓨터에는 Apple 칩용(arm64) 파일이 훨씬 빠릅니다.')
  })
  it('문제가 있는 줄만 표시한다', () => {
    expect(statusLines(input()).filter((l) => l.bad).map((l) => l.label)).toEqual(['마지막 알림', '시작 메뉴 바로가기', '두 컴퓨터 맞추기'])
  })
  it('실행 방식을 알아본다', () => {
    const o = { platform: 'win32', packaged: true, portable: undefined, execPath: '/apps/DotMemo/DotMemo.exe', exists: () => false }
    expect(installKind(o)).toBe('zip')
    expect(installKind({ ...o, exists: (p) => p.endsWith('Uninstall DotMemo.exe') })).toBe('installed')
    expect(installKind({ ...o, portable: 'D:\\DotMemo.exe' })).toBe('portable')
    expect(installKind({ ...o, platform: 'darwin' })).toBe('mac')
    expect(installKind({ ...o, packaged: false })).toBe('dev')
  })
})

describe('알림 결과', () => {
  const note: Note = { title: '제목', body: '', onClick: () => {} }
  it('실패하면 기억하고 로그에 남긴다', () => {
    let reply: (e: string | null) => void = () => {}
    const logged: string[] = []
    const n = new Notifier({ notify: (_n, done) => { reply = done } }, (where, e) => logged.push(`${where}: ${(e as Error).message}`), () => new Date('2026-12-23T00:00:00Z'))
    expect(n.last).toBeNull()
    n.show(note)
    expect(n.last).toEqual({ at: '2026-12-23T00:00:00.000Z', state: 'sent' })
    reply('권한 없음')
    expect(n.last?.state).toBe('failed')
    expect(logged).toEqual(['notification: 권한 없음'])
    n.show(note)
    reply(null)
    expect(n.last?.state).toBe('shown')
    expect(logged).toHaveLength(1)
  })
})
