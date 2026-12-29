// @vitest-environment happy-dom
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { COMMANDS, shortcutOf } from '../../../src/shared/commands'
import { TOOLS } from '../../../src/shared/tools/registry'
import { appendCapture, captureBody, captureTitle } from '../../../src/shared/quick-note'
import { tr } from '../../../src/shared/i18n'
import { EARLIER, OLD_RELEASES } from '../../../src/renderer/src/features/settings/changelog'
import { GUIDE } from '../../../src/renderer/src/features/settings/guide'
import { WHATS_NEW } from '../../../src/renderer/src/features/settings/whats-new'

// 화면 모듈이 불러올 때 window.snotion을 참조한다
let keys: typeof import('../../../src/renderer/src/features/settings/keys')
let timer: typeof import('../../../src/renderer/src/features/settings/FocusTimer')
let report: typeof import('../../../src/renderer/src/features/views/model/report')
let templates: typeof import('../../../src/renderer/src/features/settings/Templates')
let exporter: typeof import('../../../src/renderer/src/features/settings/Export')
let snapshots: typeof import('../../../src/renderer/src/features/settings/Snapshots')
beforeAll(async () => {
  vi.stubGlobal('snotion', new Proxy({ platform: 'win32' }, { get: (t, k) => (k === 'platform' ? t.platform : new Proxy({}, { get: () => () => Promise.resolve(null) })) }))
  const dir = '../../../src/renderer/src/features/settings'
  ;[keys, timer, report, templates, exporter, snapshots] = await Promise.all([import(`${dir}/keys`), import(`${dir}/FocusTimer`), import('../../../src/renderer/src/features/views/model/report'), import(`${dir}/Templates`), import(`${dir}/Export`), import(`${dir}/Snapshots`)])
})

describe('단축키 검사', () => {
  it('기본 단축키끼리 겹치지 않는다', () => {
    expect([...keys.conflicts({})]).toEqual([])
  })
  it('수식키 없는 글자와 복사·붙여넣기를 거부한다', () => {
    expect(keys.checkShortcut('new_entry', 'N', {})).toMatchObject({ ok: false })
    expect(keys.checkShortcut('new_entry', 'Shift+N', {})).toMatchObject({ ok: false })
    expect(keys.checkShortcut('new_entry', 'Ctrl+C', {})).toMatchObject({ ok: false, reason: expect.stringContaining('복사') })
    expect(keys.checkShortcut('new_entry', 'F9', {})).toEqual({ ok: true })
  })
  it('편집기가 먼저 처리하는 조합은 받지 않는다', () => {
    for (const k of ['Ctrl+L', 'Ctrl+U', 'Ctrl+Enter', 'Ctrl+Shift+Z', 'Ctrl+C']) expect(keys.checkShortcut('go_tasks', k, {})).toMatchObject({ ok: false })
    expect(keys.checkShortcut('redo', 'Ctrl+Shift+Z', {})).toEqual({ ok: true })
  })
  it('다른 명령과 겹치면 그 명령을 알려 주고 서로 바꿀 값을 만든다', () => {
    const r = keys.checkShortcut('new_entry', 'Ctrl+T', {})
    expect(r).toMatchObject({ ok: false, swapWith: { id: 'today' } })
    const next = keys.swapValues('new_entry', 'today', 'Ctrl+T', {})
    expect([shortcutOf('new_entry', next), shortcutOf('today', next)]).toEqual(['Ctrl+T', 'Ctrl+N'])
    expect([...keys.conflicts(next)]).toEqual([])
  })
  it('지금 단축키가 없는 명령과는 맞바꾸지 않는다', () => {
    const r = keys.checkShortcut('go_tasks', 'Ctrl+T', {})
    expect(r).toMatchObject({ ok: false })
    expect('swapWith' in r && r.swapWith).toBeFalsy()
  })
  it('구버전 키 이름으로 저장된 충돌도 찾는다', () => {
    const s = { shortcut_go_tasks: 'Ctrl+OemComma' }
    expect(keys.conflicts(s).get('go_tasks')).toEqual(['settings'])
    expect(keys.customized(s).map((c) => c.id)).toEqual(['go_tasks'])
    expect(keys.customized({ shortcut_settings: 'Ctrl+OemComma' })).toEqual([])
  })
})

describe('빠른 메모 형식', () => {
  it('기존 본문을 바꾸지 않고 끝에 덧붙인다', () => {
    expect(appendCapture('', '메모', '09:05')).toBe('> ⚡ 09:05\n\n메모')
    expect(appendCapture('본문', '메모', '09:05')).toBe('본문\n\n> ⚡ 09:05\n\n메모')
    expect(appendCapture('본문\n', '메모', '09:05')).toBe('본문\n\n> ⚡ 09:05\n\n메모')
    expect(appendCapture('본문\n\n', '메모', '09:05')).toBe('본문\n\n> ⚡ 09:05\n\n메모')
  })
  it('CRLF 본문에는 CRLF로 덧붙인다', () => {
    const out = appendCapture('가\r\n나\r\n', '한 줄\n두 줄', '23:59')
    expect(out).toBe('가\r\n나\r\n\r\n> ⚡ 23:59\r\n\r\n한 줄\r\n두 줄')
    expect(out.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
  })
  it('첫 줄을 40자까지 제목으로 쓴다', () => {
    expect(captureTitle('\n- [ ] 보고서 쓰기\n둘째 줄')).toBe('보고서 쓰기')
    expect(captureTitle('1. [ ] 보고서 쓰기')).toBe('보고서 쓰기')
    // 날짜로 시작하는 줄에서 앞 숫자를 떼지 않는다
    expect(captureTitle('12. 24. 송년회')).toBe('12. 24. 송년회')
    expect(captureTitle('가'.repeat(40))).toBe('가'.repeat(40))
    expect(captureTitle('가'.repeat(41))).toBe(`${'가'.repeat(40)}…`)
    expect(captureBody('x', '01:02')).toBe('> ⚡ 01:02\n\nx')
  })
})

describe('보고서 기간', () => {
  it('주는 월요일에 시작한다', () => {
    expect(report.reportPeriod('weekly', 0, '2026-12-22')).toMatchObject({ anchor: '2026-12-21', title: '주간 보고서 2026-12-21' })
    expect(report.reportPeriod('weekly', 0, '2026-12-27').anchor).toBe('2026-12-21')
    expect(report.reportPeriod('weekly', -1, '2027-01-04').anchor).toBe('2026-12-28')
  })
  it('월말에도 한 달씩 옮긴다', () => {
    expect(report.reportPeriod('monthly', -1, '2026-03-31')).toMatchObject({ anchor: '2026-02-01', title: '월간 보고서 2026년 02월' })
    expect(report.reportPeriod('monthly', -1, '2026-01-15').anchor).toBe('2025-12-01')
  })
  it('다른 달이나 다른 해에 걸치면 달과 해를 적는다', () => {
    expect(report.reportPeriod('weekly', 0, '2026-12-22').label).toBe('12월 21일 – 27일')
    // 5.5까지 설정에 적어 둔 값에는 '일지에 적은 글'이 없다. 켠 것으로 읽지 않는다
    expect(report.pickFromSettings({ v5_report_weekly_off: 'stats', v5_report_links: 'true' })).toEqual({ weekly: ['stats'], monthly: [], projects: [], links: true })
    expect(report.reportPeriod('weekly', 0, '2026-12-30').label).toBe('12월 28일 – 1월 3일')
    expect(report.reportPeriod('weekly', -1, '2027-01-04').label).toBe('2026년 12월 28일 – 1월 3일')
  })
})

it('5.5까지 설정에 적어 둔 보고서 선택을 이어서 쓴다', () => {
  expect(report.pickFromSettings({ v5_report_weekly_off: 'stats,next', v5_report_monthly_off: '', v5_report_projects_off: 'p1,-', v5_report_links: 'false' }))
    .toEqual({ weekly: ['stats', 'next'], monthly: [], projects: ['p1', '-'], links: false })
  expect(report.pickFromSettings({})).toEqual({ weekly: [], monthly: [], projects: [], links: true })
})

describe('집중 타이머', () => {
  it('네 번째 집중 뒤에는 길게 쉰다', () => {
    let t = timer.startPhase('focus', 0, 0)
    const seen: string[] = []
    for (let i = 0; i < 9; i++) { seen.push(t.phase); t = timer.nextPhase(t, 0) }
    expect(seen).toEqual(['focus', 'short', 'focus', 'short', 'focus', 'short', 'focus', 'long', 'focus'])
    expect(timer.startPhase('focus', 0, 1000).endsAt).toBe(1000 + 25 * 60_000)
  })
})

describe('파일과 인자 해석', () => {
  it('구버전 .sntemplate을 읽고 이름 없는 항목은 버린다', () => {
    expect(templates.parseTemplates('\uFEFF[{"name":" 회의 ","content":"a","exportedAt":"x"},{"name":"","content":"b"}]')).toEqual([{ name: '회의', content: 'a' }])
    expect(templates.parseTemplates('{"Name":"하나","Content":"c"}')).toEqual([{ name: '하나', content: 'c' }])
    expect(() => templates.parseTemplates('[]')).toThrow()
    expect(() => templates.parseTemplates('글')).toThrow()
  })
  it('내보내기 대상의 여러 인자 모양을 받는다', () => {
    expect([undefined, '', 'a', ['a', 'b'], [], { entryIds: ['c'] }].map(exporter.exportIds)).toEqual([null, null, ['a'], ['a', 'b'], null, ['c']])
  })
  it('버전 비교는 줄바꿈 방식 차이를 무시하고 바뀐 줄만 남긴다', () => {
    expect(snapshots.changedLines('a\r\nb', 'a\nb')).toEqual([])
    const body = Array.from({ length: 20 }, (_, i) => `줄 ${i}`)
    const next = body.with(10, '바뀜')
    const out = snapshots.changedLines(body.join('\n'), next.join('\n'))
    expect(out.filter((l) => l.t === '+' || l.t === '-')).toEqual([{ t: '-', text: '줄 10' }, { t: '+', text: '바뀜' }])
    expect(out.filter((l) => l.t === '…')).toEqual([{ t: '…', text: '같은 내용 7줄' }, { t: '…', text: '같은 내용 6줄' }])
  })
})

describe('도움말', () => {
  it('가이드가 가리키는 명령이 실제로 있다', () => {
    const ids = new Set([...COMMANDS.map((c) => c.id), ...TOOLS.flatMap((t) => t.globalKeys).map((k) => k.setting as string)])
    const used = GUIDE.flatMap((s) => s.items).flatMap((i) => [...tr(i.text).replace(/`[^`]*`/g, '').matchAll(/\{\{([a-z0-9_]+)\}\}/g)].map((m) => m[1]!))
    expect(used.filter((id) => !ids.has(id) && id !== 'v5_global_capture_shortcut')).toEqual([])
  })
  it('변경 이력에 날짜와 이모지가 없다', () => {
    const all = JSON.stringify([...WHATS_NEW, ...EARLIER, ...OLD_RELEASES])
    expect(OLD_RELEASES).toHaveLength(42)
    // 다른 언어로 옮기는 것은 최근 다섯 버전이다. 새 버전을 더하면 가장 오래된 것을 EARLIER로 내린다
    expect(WHATS_NEW).toHaveLength(5)
    expect(new Set([...WHATS_NEW, ...EARLIER, ...OLD_RELEASES].map((r) => r.version)).size).toBe(WHATS_NEW.length + EARLIER.length + OLD_RELEASES.length)
    expect(all.match(/\p{Emoji_Presentation}|\uFFFD|20\d\d[-.년]\s?\d/gu)).toBeNull()
  })
})
