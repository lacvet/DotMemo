/**
 * 화면의 언어가 다른 두 컴퓨터를 맞춘다. 저장되는 글은 언어를 따르지 않거나, 따르더라도 갈라지지 않아야 한다.
 * 이미 나간 5.19.0은 git에서 꺼내 실제로 돌린다. 이력이 없는 곳에서는 건너뛴다
 */
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { todayId } from '../../../src/main/repos/entries'
import { SyncEngine } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { journalTexts } from '../../../src/main/services/sync/journal'
import { SyncStore } from '../../../src/main/services/sync/store'
import { report } from '../../../src/main/services/stats/report'
import { allTexts } from '../../../build/texts'

import { type Lang, lang, setTexts } from '../../../src/shared/i18n'
import { localDate, resolveTemplate } from '../../../src/shared/text'

const NOW = { Core, DataPaths, SyncEngine, SyncFolder, SyncStore }
type Code = typeof NOW
const APP = resolve(__dirname, '../../..')
const OLD = '25953a3'
const hasOld = ((): boolean => {
  try {
    execFileSync('git', ['cat-file', '-e', `${OLD}^{commit}`], { cwd: APP, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})()
let oldDir = ''
async function oldCode(): Promise<Code> {
  if (!oldDir) {
    mkdirSync(join(APP, 'out'), { recursive: true })
    oldDir = mkdtempSync(join(APP, 'out', 'old-'))
    const tar = join(oldDir, 'old.tar')
    execFileSync('git', ['archive', '-o', tar, OLD, 'src/main', 'src/shared'], { cwd: APP })
    execFileSync('tar', ['-xf', tar, '-C', oldDir])
  }
  const at = <T>(path: string): Promise<T> => import(/* @vite-ignore */ join(oldDir, 'src/main', path)) as Promise<T>
  const [core, paths, engine, folder, store] = await Promise.all([
    at<typeof import('../../../src/main/core')>('core.ts'), at<typeof import('../../../src/main/db/paths')>('db/paths.ts'), at<typeof import('../../../src/main/services/sync/engine')>('services/sync/engine.ts'),
    at<typeof import('../../../src/main/services/sync/folder')>('services/sync/folder.ts'), at<typeof import('../../../src/main/services/sync/store')>('services/sync/store.ts')
  ])
  return { Core: core.Core, DataPaths: paths.DataPaths, SyncEngine: engine.SyncEngine, SyncFolder: folder.SyncFolder, SyncStore: store.SyncStore }
}
afterAll(() => { if (oldDir) rmSync(oldDir, { recursive: true, force: true }) })

const WORDS = { '📅 일일 업무 일지': '📅 Daily log', '@본문 tpl-daily': '# {{date}} log\n\n## Today\n- [ ] \n' }
/** 앱에 들어가는 글 */
const real = (l: Lang): Record<string, string> => Object.fromEntries(Object.entries(allTexts()).map(([k, v]) => [k, v[l]!]))
let root: string
let clock: number
const open: { close(): void }[] = []
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'snotion-lang-')); clock = Date.now() - 3_600_000 })
afterEach(() => {
  setTexts('ko')
  for (const c of open.splice(0)) c.close()
  rmSync(root, { recursive: true, force: true })
})

/** 이 컴퓨터가 일하는 동안에만 화면의 언어를 바꾼다 */
async function pc(name: string, screen: Lang, code: Code = NOW, words: Record<string, string> = WORDS) {
  const core = await code.Core.open(new code.DataPaths('', join(root, name)))
  open.push(core)
  const store = new code.SyncStore(core)
  const folder = new code.SyncFolder(join(root, 'shared'), randomUUID().replaceAll('-', '').slice(0, 12))
  const engine = new code.SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
  const mark = await folder.create()
  store.setup('t')
  const as = async <T>(f: () => T | Promise<T>): Promise<T> => {
    setTexts(screen, screen === 'ko' ? {} : words)
    try {
      return await f()
    } finally {
      setTexts('ko')
    }
  }
  return {
    core, as, engine, sync: () => as(() => engine.run(mark)),
    entries: () => core.db.all('SELECT id, title, content FROM entries WHERE deleted_at IS NULL ORDER BY id'),
    templates: () => core.db.all('SELECT id, name, content FROM templates ORDER BY id'),
    /** 오늘 일지를 만들고 앱이 넣은 첫 줄 뒤에 쓴다 */
    write: (day: string, more: (seed: string) => string) => as(() => {
      const e = core.entries.journal(day, true)!
      core.entries.update(e.id, { content: more(e.content) })
    })
  }
}
type Pc = Awaited<ReturnType<typeof pc>>
async function settle(...all: Pc[]): Promise<void> {
  for (let i = 0; i < 4; i++) for (const p of all) await p.sync()
  for (const p of all.slice(1)) expect(p.entries()).toEqual(all[0]!.entries())
}
const filesIn = (dir: string): string[] => readdirSync(dir, { recursive: true }).map(String).filter((f) => statSync(join(dir, f)).isFile())
/** 공유 폴더가 늦게 옮겨질 때처럼, 서로 상대가 이번에 올린 것을 보지 못한 채 맞춘다 */
async function together(all: readonly Pc[]): Promise<void> {
  const [shared, before] = [join(root, 'shared'), join(root, 'before')]
  cpSync(shared, before, { recursive: true })
  const made: string[] = []
  for (const [i, p] of all.entries()) {
    rmSync(shared, { recursive: true })
    cpSync(before, shared, { recursive: true })
    await p.sync()
    made.push(join(root, `made-${i}`))
    cpSync(shared, made[i]!, { recursive: true })
  }
  const same = (a: string, b: string): boolean => { try { return readFileSync(a).equals(readFileSync(b)) } catch { return false } }
  rmSync(shared, { recursive: true })
  cpSync(before, shared, { recursive: true })
  for (const dir of made) {
    for (const f of filesIn(dir)) if (!same(join(dir, f), join(before, f))) cpSync(join(dir, f), join(shared, f))
    rmSync(dir, { recursive: true })
  }
  rmSync(before, { recursive: true })
}
const DAY = '2026-12-23'
const ISO = '# 2026-12-23\n\n'
const plus = (line: string) => (seed: string): string => `${seed}${line}\n`
/** 첫 줄 뒤의 빈 줄을 지우고 이어 쓴 것 */
const tight = (line: string) => (seed: string): string => `${seed.trimEnd()}\n${line}\n`

describe('언어가 다른 두 컴퓨터가 같은 날의 일지를 각자 만들었다', () => {
  const cases: [string, Lang, Lang, (s: string) => string, (s: string) => string][] = [
    ['한국어와 영어', 'ko', 'en', plus('- 가'), plus('- b')],
    ['일본어와 베트남어', 'ja', 'vi', plus('- 가'), plus('- b')],
    ['한국어와 영어, 영어 쪽이 빈 줄을 지웠다', 'ko', 'en', plus('- 가'), tight('- b')],
    ['중국어와 영어, 한쪽이 빈 줄을 지웠다', 'zh-Hans', 'en', plus('- 가'), tight('- b')]
  ]
  it.each(cases)('%s: 사본 없이 하나로 합쳐진다', async (_what, x, y, first, second) => {
    const [a, b] = [await pc('a', x), await pc('b', y)]
    await a.write(DAY, first)
    await b.write(DAY, second)
    await settle(a, b)
    const [one, ...more] = a.entries()
    expect(more).toEqual([])
    expect(one!['id']).toBe(todayId(DAY))
    expect(one!['content']).toMatch(/^# 2026-12-23\n/)
    expect(one!['content']).toContain('- 가')
    expect(one!['content']).toContain('- b')
    // 어느 쪽에서 다시 열어도 새 일지를 만들지 않는다
    for (const p of [a, b]) expect((await p.as(() => p.core.entries.journal(DAY, true)))!.id).toBe(todayId(DAY))
  })
  it('아무것도 적지 않은 일지는 다른 쪽이 쓴 글을 밀어내지 않는다', async () => {
    const [a, b] = [await pc('a', 'ko'), await pc('b', 'en')]
    await a.write(DAY, plus('- 가'))
    await b.write(DAY, (s) => s)
    await settle(a, b)
    expect(a.entries()).toMatchObject([{ content: `${ISO}- 가\n` }])
  })
  it('날짜를 적은 모양이 다른 링크도 그 일지를 연다', async () => {
    const [a, b] = [await pc('a', 'ko'), await pc('b', 'en')]
    await b.write(DAY, plus('- b'))
    const from = a.core.entries.create({ title: '가', content: '[[2026년 12월 23일]] [[2026-12-23]]' }).id
    await settle(a, b)
    for (const p of [a, b]) {
      expect(p.core.links.forEntry(from)).toMatchObject({ outgoing: [{ entryId: todayId(DAY) }], unresolved: [] })
      expect(p.core.links.forEntry(todayId(DAY)).backlinks.map((l) => l.entryId)).toEqual([from])
      for (const t of ['2026년 12월 23일', DAY]) expect(p.core.entries.findByTitle(t)?.id).toBe(todayId(DAY))
    }
  })
  it('빈 일지는 어느 모양이어도 보고서에 넣지 않는다', async () => {
    const day = localDate()
    for (const l of ['ko', 'en'] as const) {
      const p = await pc(l, l)
      await p.write(day, (s) => s)
      const none = await pc(`${l}-none`, l)
      const upTo = (db: Core['db']): string => report(db, 'weekly', day).split('## 통계')[0]!
      expect(upTo(p.core.db)).toEqual(upTo(none.core.db))
    }
  })
})

describe('앱이 넣은 첫 줄을 고친 일지도 같은 언어일 때와 똑같이 합쳐진다', () => {
  const add = (line: string) => (s: string): string => `${s.replace(/\n*$/, '\n\n')}${line}\n`
  const trip = (s: string): string => s.replace(/^(# .*)$/m, '$1 출장')
  const bare = (s: string): string => s.replace(/^# .*\n+/, '')
  const above = (s: string): string => `메모\n${s}`
  const both = (f: (s: string) => string) => (s: string): string => add('- 가')(f(s))
  const edits: [string, (s: string) => string, (s: string) => string][] = [
    ['제목을 늘렸다', both(trip), add('- b')], ['제목을 지웠다', both(bare), add('- b')], ['제목 위에 적었다', both(above), add('- b')],
    ['둘 다 제목 위에 날짜가 든 제목을 적었다', (s) => add('- 가')(`## ${DAY} 회의\n\n${s}`), (s) => add('- b')(`## ${DAY} 통화\n\n${s}`)],
    ['둘 다 제목을 다르게 고쳤다', both(trip), (s) => add('- b')(s.replace(/^(# .*)$/m, '$1 trip'))], ['한쪽은 모두 지웠다', () => '', add('- b')]
  ]
  async function run(x: Lang, y: Lang, one: (s: string) => string, two: (s: string) => string): Promise<string[]> {
    const [a, b] = [await pc('a', x), await pc('b', y)]
    await a.write(DAY, one)
    // 같은 순간에 적으면 줄의 차례가 요약값으로 정해져 되풀이할 때마다 다르다
    await new Promise((done) => setTimeout(done, 8))
    await b.write(DAY, two)
    await settle(a, b)
    const out = a.entries().map((e) => String(e['content']).replaceAll('2026년 12월 23일', DAY))
    for (const c of open.splice(0)) c.close()
    rmSync(root, { recursive: true, force: true })
    return out.sort()
  }
  it.each(edits)('%s', async (_what, one, two) => {
    for (const [f, g] of [[one, two], [two, one]] as const) {
      const same = await run('ko', 'ko', f, g)
      for (const [x, y] of [['ko', 'en'], ['en', 'ko'], ['en', 'en'], ['ja', 'vi']] as const) {
        expect([x, y, ...(await run(x, y, f, g))]).toEqual([x, y, ...same])
      }
    }
  }, 30_000)
})

describe('사람이 적은 날짜를 앱이 넣은 첫 줄로 알지 않는다', () => {
  const block = (s: string): string => `# ${DAY} 업무 일지\n\n- 가\n\n${s}`
  it('제목 위에 날짜가 든 제목을 적고 동시에 맞추어도 글이 되풀이되지 않는다', async () => {
    const pairs = [
      ['ko', 'en', NOW], ['en', 'ko', NOW], ['ko', 'ko', NOW],
      ...(hasOld ? [['ko', 'en', await oldCode()], ['ko', 'ko', await oldCode()]] as const : [])
    ] as const
    const others = [(s: string): string => s, plus('- b')]
    /** 한국어 화면에서 첫 줄을 손으로 `# 2026-12-23`으로 바꿨고, 다른 쪽은 첫 줄을 늘렸다 */
    const typed = [
      (s: string): string => plus('- 가')(s.replace(/^# .*$/m, `# ${DAY}`)),
      (s: string): string => plus('- b')(s.replace(/^(# .*)$/m, '$1 출장'))
    ] as const
    const cases = [...others.map((o) => [block, o] as const), typed]
    for (const [x, y, code] of pairs) for (const [one, other] of cases) {
      const [a, b] = [await pc('a', x, code), await pc('b', y)]
      await a.write(DAY, one)
      await b.write(DAY, other)
      for (let i = 0; i < 6; i++) await together([a, b])
      await settle(a, b)
      for (const e of a.entries()) expect(String(e['content']).split('- 가').length).toBeLessThanOrEqual(2)
      expect(a.entries().map((e) => e['content']).join('\n')).toContain('- 가')
      for (const c of open.splice(0)) c.close()
      rmSync(root, { recursive: true, force: true })
    }
  }, 60_000)
  it('코드 안에 적은 날짜는 바꾸지 않는다', () => {
    const code = `\`\`\`sh\n# ${DAY}\nls\n\`\`\`\n`
    for (const text of ['# 2026년 12월 23일 출장\n\n- b\n', '# 2026년 12월 23일\n\n- b\n']) {
      expect(journalTexts(DAY, { title: '가', text: code }, { title: '나', text })[1]).toBe(code)
    }
  })
})

describe('앱이 넣어 둔 글은 어느 언어에서 고쳐도 다른 컴퓨터의 것을 바꾸지 않는다', () => {
  const two = async (): Promise<[Pc, Pc]> => [await pc('a', 'ko'), await pc('b', 'en', NOW, real('en'))]
  it('스니펫 하나를 더해도 기본 스니펫은 한국어 원문으로 저장된다', async () => {
    const [a, b] = await two()
    const seed = a.core.snippets.all()
    const seen = await b.as(() => {
      b.core.snippets.save('mine', 'hello')
      // 고치지 않고 저장한 것도 원문이다
      b.core.snippets.save('mtg', b.core.snippets.all()['mtg']!)
      return b.core.snippets.all()
    })
    expect(seen['mtg']).toContain('Meeting')
    await settle(a, b)
    for (const p of [a, b]) expect(p.core.snippets.stored()).toEqual({ ...seed, mine: 'hello' })
    await b.as(() => b.core.snippets.save('mtg', '## Mine'))
    await settle(a, b)
    expect(a.core.snippets.all()).toEqual({ ...seed, mine: 'hello', mtg: '## Mine' })
  })
  it('기본 템플릿의 이름만 바꾸면 이름만 간다', async () => {
    const [a, b] = await two()
    const seed = a.core.templates.get('tpl-daily')!
    await b.as(() => b.core.templates.save({ ...b.core.templates.get('tpl-daily')!, name: 'My day' }))
    await settle(a, b)
    expect(a.core.templates.get('tpl-daily')).toEqual({ ...seed, name: 'My day' })
    expect(await b.as(() => b.core.templates.get('tpl-daily'))).toMatchObject({ name: 'My day', content: real('en')['@본문 tpl-daily'] })
  })
  it('내보낸 템플릿 파일을 다른 언어의 화면에서 가져와도 기본 템플릿이 두 벌이 되지 않는다', async () => {
    const [a, b] = await two()
    const file = (p: Pc): Promise<{ name: string; content: string }[]> => p.as(() => p.core.templates.list().map((t) => ({ name: t.name, content: t.content })))
    const [ko, en] = [await file(a), await file(b)]
    expect(en.filter((x) => ko.some((y) => y.name === x.name))).toEqual([])
    for (const p of [a, b]) for (const f of [ko, en]) expect(await p.as(() => p.core.templates.bring(f))).toEqual([])
    // 고친 것과 지운 것은 새 템플릿으로 더한다
    a.core.templates.save({ ...a.core.templates.get('tpl-daily')!, content: '# 내 것' })
    a.core.templates.remove('tpl-idea')
    expect(a.core.templates.bring([...en.slice(0, 1), ...en.filter((x) => x.name.includes('Idea'))])).toHaveLength(2)
    // 손으로 고친 파일도 새 템플릿이다
    expect(a.core.templates.bring([{ ...en[1]!, content: `${en[1]!.content}\n더함` }])).toHaveLength(1)
  })
  it('반복 템플릿이 두 컴퓨터에서 만든 빈 기록은 하나로 남고, 밀려난 빈 글을 알리지 않는다', async () => {
    const at = new Date(2026, 11, 23, 9)
    for (const typed of [false, true]) {
      const [a, b] = await two()
      a.core.recurring.create({ templateId: 'tpl-daily', recurType: 'daily' })
      await settle(a, b)
      expect(await b.as(() => b.core.recurring.list()[0]!.templateName)).toBe(real('en')['📅 일일 업무 일지'])
      for (const p of [a, b]) expect(await p.as(() => p.core.recurring.runDue(at))).toBe(1)
      const [made] = a.entries()
      if (typed) a.core.entries.update(String(made!['id']), { content: `${made!['content']}\n- 적은 글\n` })
      const kept = []
      for (let i = 0; i < 3; i++) for (const p of [a, b]) kept.push(...(await p.sync()).kept)
      expect(a.entries()).toEqual(b.entries())
      expect(a.entries()).toHaveLength(1)
      // 적은 글이 있으면 본문이나 버전 기록에 남고, 버전 기록으로 간 것은 알린다
      const all = [a, b].flatMap((p) => [...p.entries(), ...p.core.db.all('SELECT content FROM snapshots')]).map((e) => String(e['content'])).join('\n')
      expect(all.includes('- 적은 글')).toBe(typed)
      expect(kept.length > 0).toBe(typed && !String(a.entries()[0]!['content']).includes('- 적은 글'))
      for (const c of open.splice(0)) c.close()
      rmSync(root, { recursive: true, force: true })
    }
  })
  it('영어 이름의 변수는 한국어 화면에서 적힌 그대로 둔다', async () => {
    const text = 'ssh {{user}}@{{project}} {{date}} {{time}} {{week}} {{day}} {{this_week}}'
    expect(resolveTemplate(text, { userName: 'kim' })).toBe(text)
    const b = (await two())[1]
    expect(await b.as(() => resolveTemplate('{{user}} {{date}} {{날짜}}', { userName: 'kim', now: new Date(2026, 11, 23) }))).toBe(`kim ${DAY} ${DAY}`)
  })
})

describe('일지의 제목을 바꾸면 날짜를 다른 모양으로 적은 링크도 따라간다', () => {
  const KO = '2026년 12월 23일'
  it.each([['ko', KO, DAY], ['en', DAY, KO]] as const)('%s 화면에서 만든 일지', async (l, title, other) => {
    const p = await pc('a', l)
    await p.write(DAY, plus('- 가'))
    const id = todayId(DAY)
    const from = p.core.entries.create({ title: '가', content: `[[${title}]] [[${other}|그날]] [[${other}#일정]]` }).id
    p.core.entries.update(id, { title: '출장 기록' })
    const { changed, kept, undo } = p.core.renameReferences(title, '출장 기록', id)
    expect({ changed, kept }).toEqual({ changed: 1, kept: 0 })
    expect(p.core.entries.get(from)!.content).toBe('[[출장 기록]] [[출장 기록|그날]] [[출장 기록#일정]]')
    p.core.entries.update(id, { title })
    p.core.undoRename(undo)
    expect(p.core.entries.get(from)!.content).toBe(`[[${title}]] [[${other}|그날]] [[${other}#일정]]`)
  })
  it('그날의 다른 일지가 남아 있으면 그 링크는 그대로 둔다', async () => {
    const p = await pc('a', 'ko')
    await p.write(DAY, plus('- 가'))
    p.core.entries.create({ title: DAY, entryDate: DAY, content: '나' })
    const from = p.core.entries.create({ title: '가', content: `[[${KO}]] [[${DAY}]]` }).id
    p.core.entries.update(todayId(DAY), { title: '출장 기록' })
    p.core.renameReferences(KO, '출장 기록', todayId(DAY))
    expect(p.core.entries.get(from)!.content).toBe(`[[출장 기록]] [[${DAY}]]`)
  })
})

it('다른 날의 기록은 제목이 날짜여도 일지가 아니다. 날짜를 다른 모양으로 적은 링크를 이어 주지도, 고치지도 않는다', async () => {
  const p = await pc('a', 'ko')
  const id = p.core.entries.create({ title: '2026.12.23', entryDate: '2026-12-20', content: '나' }).id
  const from = p.core.entries.create({ title: '가', content: '[[2026년 12월 23일]] [[2026.12.23]]' }).id
  expect(p.core.links.forEntry(from)).toMatchObject({ outgoing: [{ entryId: id }], unresolved: ['2026년 12월 23일'] })
  p.core.entries.update(id, { title: '회의' })
  p.core.renameReferences('2026.12.23', '회의', id)
  expect(p.core.entries.get(from)!.content).toBe('[[2026년 12월 23일]] [[회의]]')
})

describe('지운 일지를 다른 언어의 화면에서 다시 만들었다', () => {
  /** a가 고친 뒤 b가 영구 삭제하고 같은 날의 일지를 다시 쓴다 */
  async function remake(x: Lang, y: Lang, told: boolean, first: number, change: boolean): Promise<Pc[]> {
    const [a, b] = [await pc('a', x), await pc('b', y)]
    await a.write(DAY, plus('- 가'))
    await settle(a, b)
    if (change) await a.write(DAY, plus('- 나'))
    b.core.entries.remove([todayId(DAY)])
    b.core.purge([todayId(DAY)])
    if (told) await b.sync()
    await b.write(DAY, plus('- b'))
    await settle(...(first ? [b, a] : [a, b]))
    return [a, b]
  }
  for (const told of [true, false]) for (const first of [0, 1]) {
    it.each([['ko', 'en'], ['en', 'ko'], ['ja', 'vi']] as [Lang, Lang][])(`%s에서 고치고 %s에서 다시 써도 같은 언어일 때와 같다 (지웠다는 말 ${told ? '올림' : '아니'}, ${first ? 'b' : 'a'}부터)`, async (x, y) => {
      for (const change of [true, false]) {
        const shape = (p: Pc): number => p.entries().length
        const [a, b] = await remake(x, y, told, first, change)
        const all = a!.entries().map((e) => e['content']).join('\n')
        expect(all).toContain('- b')
        if (change) expect(all).toContain('- 나')
        expect(shape(b!)).toBe(shape(a!))
        for (const p of [a!, b!]) expect((await p.as(() => p.core.entries.journal(DAY, true)))!.id).toBe(todayId(DAY))
        const count = shape(a!)
        for (const c of open.splice(0)) c.close()
        rmSync(root, { recursive: true, force: true })
        expect(count).toBe(shape((await remake(x, x, told, first, change))[0]!))
        for (const c of open.splice(0)) c.close()
        rmSync(root, { recursive: true, force: true })
      }
    })
  }
})

it('손대지 않은 기본 템플릿은 언어가 달라도 오가지 않고, 옮긴 글을 그대로 저장해도 원문이 남는다', async () => {
  const [a, b] = [await pc('a', 'ko'), await pc('b', 'en')]
  const seed = a.templates()
  await b.as(() => {
    const t = b.core.templates.get('tpl-daily')!
    expect(t).toMatchObject({ name: '📅 Daily log', content: WORDS['@본문 tpl-daily'] })
    expect(b.core.templates.list().find((x) => x.id === 'tpl-daily')).toEqual(t)
    expect(b.core.templates.render('tpl-daily', null, new Date(2026, 11, 23))).toMatch(/^# 2026-12-23 log\n/)
    b.core.templates.save(t)
    // 지웠다가 실행 취소
    b.core.templates.remove(t.id)
    b.core.templates.save(t)
  })
  await settle(a, b)
  expect(a.templates()).toEqual(seed)
  expect(b.templates()).toEqual(seed)
  // 고치면 고친 글이 간다
  await b.as(() => b.core.templates.save({ ...b.core.templates.get('tpl-daily')!, content: '# Mine\n' }))
  await settle(a, b)
  for (const p of [a, b]) {
    // 고치지 않은 이름은 저장할 때 한국어 원문이고, 보일 때 화면의 언어다
    expect(p.core.templates.get('tpl-daily')).toMatchObject({ name: '📅 일일 업무 일지', content: '# Mine\n' })
    expect(await p.as(() => p.core.templates.get('tpl-daily')!.name)).toBe(p === b ? '📅 Daily log' : '📅 일일 업무 일지')
  }
  expect(lang()).toBe('ko')
})

it('같은 곳을 다르게 고치면 어느 언어에서나 같은 사본 하나가 생긴다', async () => {
  const [a, b] = [await pc('a', 'ko'), await pc('b', 'en')]
  const id = a.core.entries.create({ title: '', content: '가' }).id
  await settle(a, b)
  a.core.entries.update(id, { content: '나' })
  b.core.entries.update(id, { content: '다' })
  await settle(a, b)
  expect(a.entries().map((e) => e['title']).sort()).toEqual(['', '제목 없음 (충돌 사본)'])
})

describe.skipIf(!hasOld)('5.19.0과 맞춘다', () => {
  it.each(['en', 'ja', 'zh-Hans', 'vi'] as const)('%s 화면의 새 앱과 일지가 하나로 합쳐진다', async (l) => {
    const [a, b] = [await pc('a', 'ko', await oldCode()), await pc('b', l)]
    await a.write(DAY, plus('- 가'))
    await b.write(DAY, plus('- b'))
    await settle(a, b)
    expect(a.entries()).toMatchObject([{ id: todayId(DAY), content: expect.stringMatching(/^# 2026-12-23\n\n(- 가\n- b|- b\n- 가)\n$/) as string }])
    // 예전 앱도 이것을 그날의 일지로 안다
    expect(a.core.entries.journal(DAY, true)!.id).toBe(todayId(DAY))
    expect(a.templates()).toEqual(b.templates())
  }, 60_000)
  it('새 앱에서 만든 일지를 예전 앱이 받아 이어 쓴다', async () => {
    const [a, b] = [await pc('a', 'ko', await oldCode()), await pc('b', 'en')]
    await b.write(DAY, plus('- b'))
    await settle(b, a)
    const e = a.core.entries.journal(DAY, true)!
    expect(e.title).toBe(DAY)
    a.core.entries.update(e.id, { content: `${e.content}- 가\n` })
    await settle(a, b)
    expect(b.entries()).toMatchObject([{ content: `${ISO}- b\n- 가\n` }])
  }, 60_000)
})
