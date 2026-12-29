/** 예전 앱의 저장한 검색을 스마트 폴더로 옮긴다 */
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import { MOVED_KEY, readSavedSearches } from '../../../src/main/repos/saved-searches'
import { createLegacyData, IDS } from '../../legacy-fixture'
import { link, settle } from '../sync/attached'
import { openCore, service, tempDir } from './helpers'

const folder = (): string => {
  const d = join(tempDir(), '구버전 SNotion')
  createLegacyData(d)
  return d
}
const settings = (dir: string): Record<string, string> => {
  const db = new DatabaseSync(join(dir, 'snotion.db'), { readOnly: true })
  const rows = db.prepare('SELECT key, value FROM app_settings').all() as { key: string; value: string }[]
  db.close()
  return Object.fromEntries(rows.map((r) => [r.key, r.value]))
}
const brief = (c: Awaited<ReturnType<typeof openCore>>) => c.smartFolders.list().filter((f) => f.id !== 'sf-1')
  .map((f) => [f.name, f.filterProject, f.filterTags, f.filterDateFrom, f.filterDateTo, f.filterKeyword])
const MOVED = [
  ['회의 [ORB 업무] #업무/회의', 'ORB 업무', '업무/회의', null, null, '회의'],
  ['설계 >2026-04-01 <2026-04-30', null, null, '2026-04-01', '2026-04-30', '설계'],
  ['검토 -취소', null, null, null, null, '검토'],
  ['회의록', null, null, null, null, '회의록']
]

describe('저장한 검색 옮기기', () => {
  it('두 형식을 읽는다. 새 키가 있으면 옛 키는 보지 않는다', () => {
    expect(readSavedSearches('가\u001Ea|b|p|t|1|2\u001F나', '옛').map((s) => [s.name, s.query, s.project, s.tag, s.after, s.before])).toEqual([
      ['가', 'a|b', 'p', 't', '1', '2'], ['나', '나', '', '', '', '']])
    expect(readSavedSearches('', '옛 검색\u001F둘').map((s) => s.query)).toEqual(['옛 검색', '둘'])
    expect(readSavedSearches('', '')).toEqual([])
  })
  it('예전 데이터를 처음 열 때 한 번 옮기고, 원래 값은 그대로 두며, 지운 폴더는 다시 만들지 않는다', async () => {
    const dir = folder()
    const before = settings(dir)
    const c = await openCore(dir)
    expect(brief(c)).toEqual(MOVED)
    expect(settings(dir)['saved_searches_v2']).toBe(before['saved_searches_v2'])
    const [first] = c.smartFolders.list().filter((f) => f.id !== 'sf-1')
    c.smartFolders.remove(first!.id)
    c.close()
    const again = await openCore(dir)
    expect(brief(again)).toEqual(MOVED.slice(1))
  })
  it('옛 키만 있어도 옮긴다', async () => {
    const dir = folder()
    const db = new DatabaseSync(join(dir, 'snotion.db'))
    db.exec("DELETE FROM app_settings WHERE key = 'saved_searches_v2'; INSERT INTO app_settings VALUES ('saved_searches', '옛 검색')")
    db.close()
    expect(brief(await openCore(dir))).toEqual([['옛 검색', null, null, null, null, '옛 검색']])
  })
  it('두 컴퓨터가 같은 데이터를 열면 같은 id다', async () => {
    const [a, b] = [await openCore(folder()), await openCore(folder())]
    const ids = (c: typeof a) => c.smartFolders.list().map((f) => f.id)
    expect(ids(a)).toEqual(ids(b))
    const shared = join(tempDir(), 'shared')
    const pcs = [await link('A', a, shared), await link('B', b, shared)]
    const conflicts = (await settle(...pcs)).flatMap((r) => r.conflicts)
    expect(conflicts).toEqual([])
    expect(brief(a)).toEqual(MOVED)
    expect(brief(b)).toEqual(MOVED)
  })
  it('합쳐 가져올 때도 같다. 못 옮긴 것을 알리고, 다시 가져와도 늘지 않는다', async () => {
    const dir = folder()
    const c = await openCore()
    const s = service(c)
    const r = await s.importLegacy(dir, 'merge')
    expect(brief(c)).toEqual(MOVED)
    expect(r.warnings.join('\n')).toContain('(필터 검색)')
    expect(r.warnings.join('\n')).toContain('검토 -취소')
    expect(c.settings.all()[MOVED_KEY]).toBeDefined()
    c.smartFolders.remove(c.smartFolders.list().find((f) => f.name === '회의록')!.id)
    await s.importLegacy(dir, 'merge')
    expect(brief(c)).toEqual(MOVED.slice(0, 3))
    expect(c.projects.get(IDS.projA)).not.toBeNull()
  })
  it('원본에서 이미 옮겼다가 지운 폴더는 합칠 때 만들지 않는다', async () => {
    const dir = folder()
    const source = await openCore(dir)
    for (const f of source.smartFolders.list()) source.smartFolders.remove(f.id)
    source.close()
    const c = await openCore()
    await service(c).importLegacy(dir, 'merge')
    expect(c.smartFolders.list()).toEqual([])
  })
  /** 데이터의 설정 하나를 바꿔 둔다 */
  const broken = (dir: string, sql: string): string => {
    const db = new DatabaseSync(join(dir, 'snotion.db'))
    db.exec(sql)
    db.close()
    return dir
  }
  it('이상한 값이 있어도 앱은 열리고 쓸 수 있는 것만 옮긴다', async () => {
    const odd = ['\u001E|||||', '이름\u001E', '\u001F\u001F', '날짜\u001Ea|||9999|0000', '{"a":1}', '없는 것\u001E||no-such||'].join('\u001F')
    for (const value of [`'${odd}'`, '12345', "x'00ff10'", "''"]) {
      const dir = broken(folder(), `UPDATE app_settings SET value = ${value} WHERE key = 'saved_searches_v2'`)
      const c = await openCore(dir)
      expect(settings(dir)[MOVED_KEY], value).toMatch(/^\[/)
      expect(brief(c).length, value).toBeLessThanOrEqual(6)
    }
  })
  it('옮기다 오류가 나면 반쯤 옮긴 것 없이 앱이 열리고, 다음에 열 때 옮긴다', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const dir = folder()
    ;(await openCore(dir)).close()
    broken(dir, `DELETE FROM app_settings WHERE key = '${MOVED_KEY}'; DELETE FROM smart_folders WHERE id <> 'sf-1';
      CREATE TRIGGER stop BEFORE INSERT ON app_settings WHEN NEW.key = '${MOVED_KEY}' BEGIN SELECT RAISE(ABORT, '막음'); END`)
    const c = await openCore(dir)
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
    expect(brief(c)).toEqual([])
    c.close()
    broken(dir, 'DROP TRIGGER stop')
    expect(brief(await openCore(dir))).toEqual(MOVED)
  })
  it('옮긴 것을 적은 값이 깨진 데이터도 끝까지 합친다', async () => {
    for (const value of ['[깨짐', '{"a":1}', 'null', '']) {
      const dir = folder()
      ;(await openCore(dir)).close()
      broken(dir, `UPDATE app_settings SET value = '${value}' WHERE key = '${MOVED_KEY}'`)
      const c = await openCore()
      await service(c).importLegacy(dir, 'merge')
      expect(brief(c), value).toEqual(MOVED)
    }
  })
})
