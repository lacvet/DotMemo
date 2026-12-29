// 회사 일정: 쉬는 날, 영업일 반복, 정리, 개인정보, 바깥 연결, 앞 버전과 맞추기, 되돌려 열기, 백업
import { join } from 'node:path'
import { nap } from '../lib/apps.mjs'
import { backup, content, enable, restore, save, settle, version } from '../lib/page.mjs'

export const title = '회사 일정'
const off = (w) => w.evaluate(() => window.snotion.views.list('days-off').then((v) => v.map((x) => `${x.config.dayOff?.from ?? '일함'} ${x.name}`).sort()))
const finish = (w, name) => w.evaluate(async (name) => {
  const t = (await window.snotion.tasks.list({})).find((x) => !x.isDone && x.text.startsWith(name))
  await window.snotion.tasks.toggle(t.id, true)
}, name)
/** 끝낸 날이 오늘이라, 끝 날짜는 넉넉히 잡는다 */
const review = (w) => w.evaluate(async () => {
  const r = await window.snotion.stats.review('2026-01-01', '2099-12-31')
  return r.projects.map((p) => `${p.name} 끝낸 일 ${p.done.map((d) => d.text + '×' + d.dates.length).sort()}, 정한 것 ${p.decisions.length}, 회의 ${p.meetings.length}`)
})
const picks = (w) => w.evaluate(() => window.snotion.views.list('report-picks').then((v) => v.length))
const open = (text) => text.split('\r\n').filter((x) => x.includes('[ ]'))
const BODY = '## 할 일\r\n- [ ] 재고 확인 (쉬는 날 빼고) (평일마다) >2026-12-26\r\n- [ ] 월 마감 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일) >2026-12-31\r\n- [ ] 다른 일  \r\n끝'
const OFF = ['2026-12-28 종무 휴무', '일함 신정']

export default async function check(kit, t) {
  const [A, B, C, D] = ['a', 'b', 'c', 'd'].map((x) => kit.dir(x))
  const shared = kit.folder('shared'), zip = join(kit.folder('zip'), '백업.zip')
  let id

  await kit.run('new', A, async (w, s) => {
    t.eq('새 앱의 버전', await version(w), kit.builds.new.version)
    id = await w.evaluate(async (body) => {
      const s = window.snotion
      await s.settings.setMany({ onboarding_completed: 'true' })
      const p = (await s.projects.create({ name: '새 포장' })).id
      await s.entries.create({ title: '한 일', entryDate: '2026-11-03', startTime: '10:00', projectId: p, content: '## 결정 사항\n- 색은 두 가지로 한다.\n\n- [x] 주간 보고 1/6 ✅ 2026-01-06\n- [x] 주간 보고 2/3 ✅ 2026-02-03\n- [x] 견적 받기 ✅ 2026-11-03' })
      return (await s.entries.create({ title: '업무', entryDate: '2026-12-26', content: body })).id
    }, BODY)
    await w.evaluate(() => {
      const row = { scope: 'days-off', type: 'list', sortOrder: 0 }, v = window.snotion.views
      return Promise.all([v.save({ ...row, id: 'v5-off:2026-12-28', name: '종무 휴무', config: { dayOff: { from: '2026-12-28', to: '2026-12-28' } } }), v.save({ ...row, id: 'v5-work:신정', name: '신정', config: { dayOff: { work: true } } })])
    })
    t.eq('만든 본문이 그대로', await content(w, id), BODY)
    await finish(w, '재고')
    const after = await content(w, id)
    const stock = open(after).filter((x) => x.includes('재고 확인'))
    t.ok('끝낸 반복 일 하나와 다음 일 하나', stock.length === 1 && after.split('\r\n').filter((x) => x.startsWith('- [x] 재고 확인')).length === 1, after)
    const due = stock[0]?.match(/>(\d{4}-\d\d-\d\d)/)?.[1]
    t.ok('다음 평일은 쉬는 날(12/28)과 주말을 건너뜀', due > '2026-12-28' && ![0, 6].includes(new Date(due + 'T12:00:00Z').getUTCDay()), due)
    const nav = w.getByRole('navigation', { name: '사이드바' })
    await nav.getByRole('button', { name: '보고서' }).click()
    const report = w.getByRole('region', { name: '보고서', exact: true })
    await report.getByRole('radio', { name: '연간' }).click()
    await report.getByRole('button', { name: '‘견적 받기’ 꼽기' }).click()
    await nap(400)
    t.eq('쉬는 날', await off(w), OFF)
    const sums = await review(w)
    t.ok('정리에 끝낸 일, 정한 것, 회의', sums.some((x) => ['새 포장', '주간 보고×2', '견적 받기×1', '정한 것 1', '회의 1'].every((y) => x.includes(y))), sums)
    t.eq('꼽은 것', await picks(w), 1)
    const net = kit.sockets(s)
    t.ok('소켓 검사가 시험의 연결은 본다', net.seen > 0, net.seen)
    t.eq('바깥으로 연 소켓', net.outside, [])
  })

  await kit.run('new', A, async (w) => {
    const raw = ['900101-1234567', '4242-4242-4242-4242', '010-0000-1234']
    const got = await w.evaluate(async (raw) => {
      const e = await window.snotion.entries.create({ title: '신청', content: `주민번호 ${raw[0]}\n카드 ${raw[1]}\n${raw[2]}` })
      const r = await window.snotion.exporter.privacy([e.id])
      return { counts: r.counts, masked: r.spots.map((x) => x.masked) }
    }, raw)
    const found = Object.values(got.counts).reduce((n, x) => n + x, 0)
    t.ok('개인정보 셋을 찾음', found === 3 && got.masked.length === 3, got)
    t.ok('찾은 것을 가려서 보임', got.masked.every((m) => raw.every((r) => !m.includes(r))), got.masked)
    await enable(w, shared)
    t.eq('새 앱이 맞춤', await settle(w), ['ok', 0])
  })

  const shared1 = []
  await kit.run('old', B, async (w) => {
    await enable(w, shared)
    t.eq('앞 버전이 받음', await settle(w), ['ok', 0])
    const got = await content(w, id)
    t.ok('받은 본문에 끝낸 일이 있음', /- \[x\] 재고 확인/.test(got), got)
    t.eq('앞 버전의 쉬는 날', await off(w), OFF)
    await finish(w, '월 마감')
    shared1.push(...open(await content(w, id)))
    t.eq('앞 버전이 끝낸 뒤 맞춤', await settle(w), ['ok', 0])
  })
  t.ok('앞 버전이 만든 다음 월말은 영업일(2027-01-29)', shared1.some((x) => x.includes('월 마감') && x.includes('>2027-01-29')), shared1)

  await kit.run('new', A, async (w) => {
    t.eq('새 앱이 받음', await settle(w), ['ok', 0])
    t.eq('새 앱이 받은 남은 일', open(await content(w, id)), shared1)
    await finish(w, '월 마감')
    const left = open(await content(w, id))
    t.ok('이어서 끝내면 다음 월말(2027-02-26)', left.some((x) => x.includes('월 마감') && x.includes('>2027-02-26')), left)
    t.ok('고치지 않은 줄은 빈칸까지 그대로', left.includes('- [ ] 다른 일  '), left)
    t.eq('새 앱의 쉬는 날', await off(w), OFF)
    t.eq('새 앱의 꼽은 것', await picks(w), 1)
  })

  let last
  await kit.run('old', A, async (w) => {
    last = await content(w, id)
    await save(w, id, last, `${last}\r\n덧붙임`)
    // 앱이 만든 오늘 일지는 돌리는 날에 따라 있기도 없기도 하다
    t.eq('앞 버전으로 연 기록', await w.evaluate(() => window.snotion.entries.list({}).then((x) => x.map((e) => e.title).filter((y) => !/^\d{4}년/.test(y)).sort())), ['신청', '업무', '한 일'])
    t.eq('앞 버전으로 연 쉬는 날', await off(w), OFF)
  })

  let sums
  await kit.run('new', A, async (w) => {
    t.eq('다시 연 본문', await content(w, id), `${last}\r\n덧붙임`)
    t.eq('다시 연 쉬는 날', await off(w), OFF)
    t.eq('다시 연 꼽은 것', await picks(w), 1)
    sums = await review(w)
    t.info('정리', sums)
    t.ok('백업 파일이 만들어짐', (await backup(w, zip)).size > 0)
  })

  for (const [which, d] of [['new', C], ['old', D]]) {
    const by = kit.builds[which].version
    await kit.run(which, d, (w) => restore(w, zip))
    await kit.run('new', d, async (w) => {
      t.eq(`${by}에서 되살린 본문`, await content(w, id), `${last}\r\n덧붙임`)
      t.eq(`${by}에서 되살린 쉬는 날`, await off(w), OFF)
      t.eq(`${by}에서 되살린 꼽은 것`, await picks(w), 1)
    })
  }
}
