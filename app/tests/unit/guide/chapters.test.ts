/** 움직이는 설명서의 자막과 단추 이름이 앱에 실제로 있는지. 앱의 이름을 바꾸면 여기서 먼저 알린다 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CHAPTERS } from '../../../src/guide/chapters'
import { pieces } from '../../../src/guide/player/timeline'
import type { Step, Target } from '../../../src/guide/script'
import { COMMANDS } from '../../../src/shared/commands'
import { settingsOf, TOOLS } from '../../../src/shared/tools/registry'

const src = resolve(import.meta.dirname, '../../../src')
const read = (dir: string, skip: RegExp): string => readdirSync(join(src, dir), { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f) && !skip.test(f)).map((f) => readFileSync(join(src, dir, f), 'utf8')).join('\n')
/** 앱의 코드. 글로 된 사용 설명서와 바뀐 점은 예전 이름이 남아 있을 수 있어 뺀다 */
const APP = read('renderer/src', /guide\.ts$|whats/i) + read('shared', /whats/i) + read('main', /whats/i)
/** 꾸며 낸 자료와 장에서 적거나 복사하는 글 */
const TYPED = CHAPTERS.map((c) => [c.before, c.scenes.map((s) => s.steps)]).flat(3).filter((s) => ['type', 'copy'].includes((s as Step).do))
const DATA = readFileSync(join(src, 'guide/data/work.ts'), 'utf8') + JSON.stringify(TYPED)
/** 이름에 값이 섞이는 것은 코드에 적힌 부분만 본다 */
const MIXED: Record<string, string> = {
  '3월 23일': 'monthDayWeek', '3월 24일': 'monthDayWeek', '10주차': '주차', '날짜 바꾸기, 지금 월요일': ', 지금 ', '기록: 포장 시안 확인': '포장 시안 확인',
  '· 무설치': '무설치', '화살표 숨기기': ' 숨기기', '이전 업체 두 곳 비교 완료': ' 완료', '인쇄소에 수량 알리기 완료': '인쇄소에 수량 알리기', '주간 보고서 2027-03-08': '주간 보고서',
  '안내문 초안 쓰기 완료': '안내문 초안 쓰기', '인쇄 견적서.csv 미리보기': ' 미리보기',
  '‘포장재는 골판지 B를 쓴다.’ 꼽기': ' 꼽기',
  '왼쪽 위 점': '왼쪽 위', '오른쪽 위 점': '오른쪽 위', '오른쪽 아래 점': '오른쪽 아래', '왼쪽 아래 점': '왼쪽 아래', '상자 숨기기': ' 숨기기', '화면 캡처 단축키': '단축키 ',
  '부터 듣기: 출시일': '부터 듣기', '부터 듣기: 안내 메일': '부터 듣기'
}

const steps = (list: readonly Step[]): Step[] => list.flatMap((s) => (s.do === 'off' ? steps(s.steps) : [s]))
const targets = (s: Step): Target[] => {
  const own = s.do === 'look' ? [...s.at] : s.do === 'drag' ? [s.at, s.to] : s.do === 'watch' ? [s.at, s.ends] : 'at' in s ? [s.at] : []
  const up = (t: Target): Target[] => [t, ...(t.inside ? up(t.inside) : [])]
  return own.flatMap(up)
}
const all = CHAPTERS.flatMap((c) => [...c.before, ...c.scenes.flatMap((s) => s.steps)])

describe('자막', () => {
  const says = CHAPTERS.flatMap((c) => c.scenes.map((s) => ({ id: c.id, say: s.say })))
  it('‘’로 적은 이름은 앱에 있다', () => {
    const names = says.flatMap(({ id, say }) => pieces(say).filter((p) => p.kind === 'name').map((p) => ({ id, name: p.text })))
    expect(names.length).toBeGreaterThan(40)
    expect(names.filter(({ name }) => !APP.includes(name))).toEqual([])
  })
  it('[[ ]]로 적은 키는 앱의 단축키다', () => {
    const known = new Set([...COMMANDS.map((c) => c.shortcut), ...Object.values(settingsOf(TOOLS)), 'Enter', 'Tab', '↓', '→', 'Ctrl+V', '?'])
    expect(says.flatMap(({ say }) => pieces(say).filter((p) => p.kind === 'key' && !known.has(p.text)))).toEqual([])
  })
  it('짧은 존댓말이고, 표기를 닫았고, 바깥 주소가 없다', () => {
    for (const { say } of says) {
      expect(say.length, say).toBeLessThanOrEqual(56)
      expect(pieces(say).filter((p) => p.kind === 'text').map((p) => p.text).join(''), say).not.toMatch(/[‘’`[\]]|https?:/)
    }
  })
})

describe('장', () => {
  it('id가 겹치지 않고 장면이 있다', () => {
    expect(new Set(CHAPTERS.map((c) => c.id)).size).toBe(CHAPTERS.length)
    for (const c of CHAPTERS) expect(c.scenes.length, c.id).toBeGreaterThan(4)
  })
  it('누르고 가리키는 것의 이름은 앱이나 꾸며 낸 자료에 있다', () => {
    const names = steps(all).flatMap(targets).filter((t) => t.by !== 'css').map((t) => MIXED[t.name] ?? t.name)
    const missing = names.filter((n) => !APP.includes(n) && !DATA.includes(n))
    expect([...new Set(missing)]).toEqual([])
  })
})
