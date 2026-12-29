// 5.30.0: 연차를, 5.31.0부터는 여러 날 일정도 넣은 자료를 앞 버전으로 열었다가 다시 열기, 저장했다고 답한 뒤 바로 꺼져도 남는지
import { nap } from '../lib/apps.mjs'
import { atLeast } from '../lib/bundle.mjs'
import { version } from '../lib/page.mjs'

export const title = '연차와 저장'
const DAYS = [['2026-12-24', 'quarter', ''], ['2026-12-29', 'day', '연말 휴가'], ['2026-12-30', 'day', '연말 휴가']]
const leave = (w) => w.evaluate(async () => (await window.snotion.views.list('leave')).map((v) => [v.id, v.config.leave]).sort())
const SPAN = { id: 'span-check', scope: 'span', type: 'list', sortOrder: 0, name: '부산 출장', config: { span: { from: '2026-12-29', to: '2027-01-05', color: '#F59E0B', memo: '숙소' } } }
const spans = (w) => w.evaluate(async () => (await window.snotion.views.list('span')).map((v) => [v.id, v.name, v.config.span]))
const bodyOf = (w, id) => w.evaluate((x) => window.snotion.entries.get(x).then((e) => e.content), id)

export default async function check(kit, t) {
  const from = (v) => atLeast(kit.builds.new.version, v)
  if (!from('5.30.0')) return t.skip(`새 앱이 ${kit.builds.new.version}입니다. 5.30.0부터 봅니다`)
  const A = kit.dir('a')
  const spanned = from('5.31.0')
  let id, before, span

  await kit.run('old', A, async (w) => {
    id = await w.evaluate(async () => {
      await window.snotion.settings.setMany({ onboarding_completed: 'true', startup_entry_behavior: 'none' })
      return (await window.snotion.entries.create({ title: '점검 일지', content: '첫 줄\n', entryDate: '2026-12-28' })).id
    })
  })
  await kit.run('new', A, async (w, s) => {
    t.eq('새 앱의 버전', await version(w), kit.builds.new.version)
    await w.evaluate((days) => Promise.all(days.map(([date, kind, memo]) => window.snotion.views.save({
      id: `v5-leave:${date}`, scope: 'leave', type: 'list', sortOrder: 0, name: '연차', config: { leave: { date, kind, ...(memo && { memo }) } }
    }))), DAYS)
    before = await leave(w)
    t.eq('넣은 연차', before.length, DAYS.length)
    if (spanned) await w.evaluate((x) => window.snotion.views.save(x), SPAN)
    span = await spans(w)
    await w.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '달력', exact: true }).click()
    await w.getByRole('button', { name: /^연차/ }).first().click()
    await w.getByRole('region', { name: '연차', exact: true }).waitFor()
    await nap(500)
    if (spanned) t.eq('달력의 여러 날 일정', await w.locator('[data-date="2026-12-30"]').getByRole('button', { name: /^일정: 부산 출장/ }).count(), 1)
    t.eq('바깥으로 연 소켓', kit.sockets(s).outside, [])
  })
  await kit.run('old', A, async (w) => {
    t.eq('앞 버전으로 연 연차 자료', await leave(w), before)
    t.eq('앞 버전으로 연 여러 날 일정', await spans(w), span)
    await w.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '달력', exact: true }).click()
    await w.getByRole('grid').first().waitFor()
    await w.evaluate((x) => window.snotion.entries.update(x, { content: '첫 줄\n앞 버전에서 고침\n' }), id)
  })
  // 저장마다 답을 받고, 마지막 답을 받자마자 강제로 끈다
  await kit.run('new', A, async (w) => {
    t.eq('다시 연 새 앱의 연차', await leave(w), before)
    t.eq('다시 연 새 앱의 여러 날 일정', await spans(w), span)
    await w.evaluate(async (x) => {
      let base = (await window.snotion.entries.get(x)).content
      for (let i = 1; i <= 200; i++) {
        const next = `${base}${i}\n`
        await window.snotion.entries.saveContent(x, base, next)
        base = next
      }
    }, id)
  }, { hard: true })
  const want = `첫 줄\n앞 버전에서 고침\n${Array.from({ length: 200 }, (_, i) => `${i + 1}\n`).join('')}`
  await kit.run('old', A, async (w) => t.eq('강제로 끈 뒤 앞 버전으로 연 본문', await bodyOf(w, id), want))
  await kit.run('new', A, async (w) => t.eq('강제로 끈 뒤 새 앱으로 연 본문', await bodyOf(w, id), want))
}
