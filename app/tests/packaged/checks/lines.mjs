// 5.29.0: 줄에 적은 #프로젝트, 이름 바꾸기와 되돌리기, 맞추는 두 컴퓨터, 앞 버전으로 되돌려 열기, 예전 앱의 저장한 검색, 밖에서 만든 마크다운 파일 열기(Docs/ai)
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { until } from '../lib/apps.mjs'
import { atLeast } from '../lib/bundle.mjs'

export const title = '줄에 적은 프로젝트'
const BODY = '- [ ] 부품 주문 #프레스_교체 @김대리 14:00 >2027-01-05\r\n- 소음이 줄었다. #프레스_교체\r\n`#프레스_교체` 코드\r\n- [ ] 회의실 예약 >2027-01-06\r\n'
const RENAMED = BODY.replace('주문 #프레스_교체', '주문 #프레스_2호').replace('줄었다. #프레스_교체', '줄었다. #프레스_2호')
const FILE = `---
title: 작업 정리 - 로그인 오류 고침
date: 2026-12-27
project: 고객 포털
tags: [작업기록, 개발]
---

## 한 일
- 로그인이 두 번 되던 오류를 고쳤다.

## 할 일
- [x] 로그인 버튼 고치기 ✅ 2026-12-27
- [ ] 회원 가입 화면도 같은지 보기 >2026-12-29
`
const body = (w, id) => w.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
/** 할 일마다 [기한, 사람까지 적힌 글, 프로젝트 이름] */
const tasks = (w) => w.evaluate(async () => {
  const s = window.snotion
  const names = new Map((await s.projects.list()).map((p) => [p.id, p.name]))
  return (await s.tasks.list({ from: '2026-12-01', to: '2027-12-31' })).map((t) => [t.dueDate, t.text, names.get(t.projectId) ?? null])
})
const quiet = (w) => w.evaluate(() => window.snotion.settings.setMany({ onboarding_completed: 'true', startup_entry_behavior: 'none' }))

export default async function check(kit, t) {
  if (!atLeast(kit.builds.new.version, '5.29.0')) return t.skip(`새 앱이 ${kit.builds.new.version}입니다. 5.29.0부터 봅니다`)
  const A = kit.dir('a')
  let id, press, undo
  await kit.run('old', A, async (w) => {
    await quiet(w)
    ;[press, id] = await w.evaluate(async (content) => {
      const p = await window.snotion.projects.create({ name: '프레스 교체' })
      return [p.id, (await window.snotion.entries.create({ title: '업무 일지', content, entryDate: '2027-01-04' })).id]
    }, BODY)
  })
  await kit.run('new', A, async (w, s) => {
    t.eq('앞 버전의 본문은 그대로', await body(w, id), BODY)
    t.eq('줄의 프로젝트', (await tasks(w)).map((x) => x[2]), ['프레스 교체', null])
    undo = await w.evaluate((p) => window.snotion.projects.update(p, { name: '프레스 2호' }).then((r) => r.marks.undo), press)
    t.eq('이름을 바꾸면 표시만 바뀐다', await body(w, id), RENAMED)
    t.eq('바꾼 뒤의 줄의 프로젝트', (await tasks(w)).map((x) => x[2]), ['프레스 2호', null])
    t.eq('바깥으로 연 소켓', kit.sockets(s).outside, [])
  })
  await kit.run('old', A, async (w) => {
    t.eq('앞 버전으로 되돌려 연 본문', await body(w, id), RENAMED)
    t.eq('앞 버전이 읽은 기한', (await tasks(w)).map((x) => x[0]), ['2027-01-05', '2027-01-06'])
  })
  await kit.run('new', A, async (w) => {
    t.eq('되돌리면 글자까지 처음과 같다', [await w.evaluate((u) => window.snotion.projects.undoMarks(u), undo), await body(w, id)], [{ left: 0 }, BODY])
  })

  // 두 컴퓨터. B가 다른 줄을 고치는 사이 A가 이름을 바꾼다
  const [B, shared] = [kit.dir('b'), kit.folder('shared')]
  await kit.run('new', B, quiet)
  await kit.run('new', A, (a) => kit.run('new', B, async (b) => {
    const sync = async (...list) => { for (const w of list) await w.evaluate(() => window.snotion.sync.runNow()) }
    for (const w of [a, b]) await w.evaluate((p) => window.snotion.sync.enable(p), shared)
    await until(async () => { await sync(a, b); return (await body(b, id)) === BODY }, 'B가 기록을 받기', 60_000)
    await a.evaluate((p) => window.snotion.projects.update(p, { name: '프레스 2호' }), press)
    await b.evaluate(() => window.snotion.entries.create({ title: 'B의 일지', content: '- 확인했다. #프레스_교체', entryDate: '2027-01-04' }))
    await until(async () => { await sync(a, b, a); return (await body(b, id)) === RENAMED }, 'B가 바뀐 이름을 받기', 60_000)
    const all = (w) => w.evaluate(async () => Promise.all((await window.snotion.entries.list({ archived: 'include' })).map((e) => window.snotion.entries.get(e.id).then((x) => [x.title, x.content]))).then((x) => x.sort()))
    await until(async () => { await sync(a, b); return (await all(a)).length === 2 }, 'A가 B의 기록을 받기', 60_000)
    t.eq('두 컴퓨터의 기록이 같고 사본이 없다', await all(a), await all(b))
    t.eq('B에서도 줄의 프로젝트', (await tasks(b)).map((x) => x[2]), ['프레스 2호', null])
  }))

  await kit.run('new', kit.dir('legacy', { legacy: true }), async (w) => {
    const got = await w.evaluate(() => window.snotion.smartFolders.list().then((l) => l.map((f) => f.name)))
    t.ok('예전 앱의 저장한 검색이 스마트 폴더로 있다', got.length > 1, got)
  })

  // 다른 AI가 쓰는 길: 마크다운 파일을 앱으로 연다
  const [C, out] = [kit.dir('c'), kit.folder('ai')]
  const file = join(out, '작업 정리.md')
  writeFileSync(file, FILE)
  await kit.run('new', C, quiet)
  for (const time of ['처음', '다시']) {
    await kit.run('new', C, async (w) => {
      const read = () => w.evaluate(async () => {
        const s = window.snotion
        const names = new Map((await s.projects.list()).map((p) => [p.id, p.name]))
        return Promise.all((await s.entries.list({})).map((e) => s.entries.get(e.id).then((x) => [x.title, x.entryDate.slice(0, 10), names.get(x.projectId) ?? null, x.tags.map((g) => g.name ?? g).sort(), x.content])))
      })
      await until(async () => (await read()).length > 0, '파일이 기록이 되기', 15_000)
      t.eq(`${time} 연 파일은 기록 하나`, await read(), [['작업 정리 - 로그인 오류 고침', '2026-12-27', '고객 포털', ['개발', '작업기록'], FILE.split('---\n')[2]]])
      t.eq(`${time}: 할 일의 프로젝트`, (await tasks(w)).map((x) => [x[0], x[2]]), [['2026-12-29', '고객 포털']])
    }, { args: [file] })
  }
}
