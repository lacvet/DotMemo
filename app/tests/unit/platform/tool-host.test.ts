import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '/없음' }, dialog: {}, BrowserWindow: class {} }))
// 창과 운영체제에 닿는 것은 이 시험에서 쓰지 않는다
vi.mock('../../../src/main/platform/tool-windows', () => ({ allowMic: vi.fn(), allowFonts: vi.fn(), allowCapture: vi.fn(), openToolWindow: vi.fn() }))
vi.mock('../../../src/main/platform/os', () => ({ os: {} }))
import { type HostParts, makeHost } from '../../../src/main/platform/tool-host'
import { Works } from '../../../src/main/platform/works'
import { same } from '../../../src/shared/i18n'
import type { ToolDef } from '../../../src/shared/tools/registry'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-host-')) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

it('도구는 자기 최근 작업만 받고, 잠긴 동안에는 받지 못한다', () => {
  let locked = false
  const works = new Works(join(dir, 'works.json'), { now: () => new Date(0), changed: () => {}, onError: () => {} })
  const host = (id: string) => makeHost({ works, isLocked: () => locked } as unknown as HostParts, { id, name: same(id) } as ToolDef)
  const paint = host('paint')
  paint.keepWork({ key: '1', title: '그리던 것', note: '100×50' })
  host('video').keepWork({ key: '1', title: '자르던 것' })
  expect(paint.works().map((x) => [x.key, x.title, x.note, x.lost])).toEqual([['1', '그리던 것', '100×50', false]])
  locked = true
  expect(paint.works()).toEqual([])
})
