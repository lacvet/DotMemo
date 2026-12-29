import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IN_USE_FILE, InUse, thisComputer } from '../../../src/main/platform/in-use'
import { sharedFolder, type SharedHost } from '../../../src/main/platform/shared-folder'
import { tempDir } from '../services/helpers'

const host = (o: Partial<SharedHost> = {}): SharedHost => ({ platform: 'darwin', env: {}, home: '/Users/me', exists: () => false, real: (p) => p, networkMounts: async () => [], ...o })

describe('동기화 폴더 알아보기', () => {
  it.each([
    ['/Users/me/Library/CloudStorage/SynologyDrive-home/기록', 'Synology Drive'], ['/Users/me/SynologyDrive/기록', 'Synology Drive'], ['/Users/me/Dropbox/a', 'Dropbox'],
    ['/Users/me/Library/CloudStorage/OneDrive-회사/a', '클라우드'], ['/Users/me/Library/Mobile Documents/com~apple~CloudDocs/a', 'iCloud Drive'], ['/Users/me/Library/CloudStorage/GoogleDrive-a@b.c/My Drive', 'Google Drive'],
    ['/Users/me/Documents/SNotion', null], ['/Users/me/내 문서/dropbox 정리', null]
  ])('%s', async (dir, want) => expect(await sharedFolder(dir, host())).toBe(want))

  it('사용자 이름이 서비스 이름과 같아도 오해하지 않는다', async () => {
    expect(await sharedFolder('/Users/box/Documents/a', host({ home: '/Users/box' }))).toBeNull()
  })
  it('숨은 표시와 네트워크 볼륨을 알아본다', async () => {
    expect(await sharedFolder('/Volumes/work/메모/a', host({ exists: (p) => p === join('/Volumes/work', '.SynologyWorkingDirectory') }))).toBe('Synology Drive')
    expect(await sharedFolder('/Volumes/nas/a', host({ networkMounts: async () => ['/Volumes/nas'] }))).toBe('네트워크 폴더')
    expect(await sharedFolder('/Users/me/link', host({ real: () => '/Users/me/Dropbox/x' }))).toBe('Dropbox')
  })
})

describe('동시 사용 감지', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  it('다른 컴퓨터가 방금까지 쓰던 폴더만 알린다', () => {
    const dir = tempDir()
    const a = new InUse(dir, { id: 'a', name: '맥' })
    const b = new InUse(dir, { id: 'b', name: '회사' })
    a.start()
    expect(a.other()).toBeNull()
    expect(b.other()?.name).toBe('맥')
    vi.advanceTimersByTime(20 * 60_000)
    expect(b.other()?.name).toBe('맥')
    a.stop()
    expect(b.other()).toBeNull()
  })
  it('꺼지면서 표시를 못 지웠어도 잠시 뒤에는 막지 않는다', () => {
    const dir = tempDir()
    writeFileSync(join(dir, IN_USE_FILE), JSON.stringify({ id: 'b', name: '회사', at: Date.now() - 6 * 60_000 }))
    expect(new InUse(dir, { id: 'a', name: '맥' }).other()).toBeNull()
    writeFileSync(join(dir, IN_USE_FILE), '{"id":')
    expect(new InUse(dir, { id: 'a', name: '맥' }).other()).toBeNull()
  })
  it('쓰는 도중에 다른 컴퓨터가 열면 한 번만 알리고, 끝낼 때 남의 표시는 지우지 않는다', () => {
    const dir = tempDir()
    const seen: string[] = []
    const a = new InUse(dir, { id: 'a', name: '맥' })
    a.start((o) => seen.push(o.name))
    const mark = (): void => writeFileSync(join(dir, IN_USE_FILE), JSON.stringify({ id: 'b', name: '회사', at: Date.now() }))
    for (let i = 0; i < 3; i++) { mark(); vi.advanceTimersByTime(60_000) }
    expect(seen).toEqual(['회사'])
    mark()
    a.stop()
    expect(JSON.parse(readFileSync(join(dir, IN_USE_FILE), 'utf8'))).toMatchObject({ id: 'b' })
  })
  it('컴퓨터 구분 값은 프로필에 남아 그대로 쓰인다', () => {
    const profile = tempDir()
    mkdirSync(profile, { recursive: true })
    expect(thisComputer(profile).id).toBe(thisComputer(profile).id)
    expect(thisComputer(tempDir()).id).not.toBe(thisComputer(profile).id)
  })
})
