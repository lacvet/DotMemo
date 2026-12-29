import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { noteRunning, runningVersion, versionNotice } from '../../../src/main/platform/running'

let dir: string
beforeEach(() => { dir = join(mkdtempSync(join(tmpdir(), 'snotion-run-')), '.profile') })
afterEach(() => rmSync(join(dir, '..'), { recursive: true, force: true }))

describe('이미 켜져 있는 DotMemo', () => {
  it('켜져 있는 것의 버전을 안다. 적지 않는 옛 버전, 끝난 프로세스의 표시, 깨진 파일은 모르는 것으로 본다', () => {
    expect(runningVersion(dir)).toBeNull()
    noteRunning(dir, '5.12.2')
    expect(runningVersion(dir)).toBe('5.12.2')
    // 5.12.2를 켰다가 강제로 끝낸 뒤 옛 버전을 켜 두었다
    noteRunning(dir, '5.12.2', spawnSync(process.execPath, ['-e', '']).pid)
    expect(runningVersion(dir)).toBeNull()
    writeFileSync(join(dir, 'running.json'), '{"version"')
    expect(runningVersion(dir)).toBeNull()
  })
  it('두 버전과 끝내는 방법을 알린다', () => {
    const q = versionNotice('5.12.2', '5.13.0', 'win32')
    expect(q.detail).toContain('지금 켜져 있는 것은 5.12.2 버전입니다. 방금 켠 5.13.0 버전을 쓰려면')
    expect(q.detail).toContain('작업 표시줄 오른쪽')
    expect(versionNotice(null, '5.12.2', 'darwin').detail).toMatch(/예전 버전입니다[\s\S]*메뉴 막대의/)
  })
})
