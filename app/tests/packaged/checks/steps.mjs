// 절차 기록: 두 번 찍고, 끝내고, 제목 없이 기록으로 만든다. 시험용 화면이라 진짜 화면은 읽지 않는다
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { until } from '../lib/apps.mjs'

export const title = '절차 기록'
const drafts = (d) => { const dir = join(d, 'StepDrafts'); return existsSync(dir) ? readdirSync(dir).filter((n) => !n.startsWith('.')) : [] }

export default async function check(kit, t) {
  const A = kit.dir('a', { window: [1280, 680] })
  await kit.run('new', A, async (w, s) => {
    await w.evaluate(() => window.snotion.steps.start())
    const bar = await s.find(/#steps\/bar/)
    const state = () => bar.evaluate(() => window.snotion.steps.state())
    await until(async () => (await state()).phase === 'live', '찍기 시작')
    for (const n of [1, 2]) {
      await bar.evaluate(() => window.snotion.steps.shoot(0))
      await until(async () => { const x = await state(); return x.count === n && !x.pending }, `${n}번째 단계`)
    }
    t.eq('찍는 동안의 초안', drafts(A).length, 1)
    await bar.evaluate(() => void window.snotion.steps.finish())
    const desk = await s.find(/#steps\/editor/)
    await desk.getByRole('button', { name: '기록 만들기' }).click()
    await desk.getByRole('dialog').getByRole('button', { name: '기록 만들기' }).click()
    const made = await until(() => w.evaluate(async () => {
      const e = (await window.snotion.entries.list({})).find((x) => x.title.includes('절차'))
      return e && { title: e.title, content: (await window.snotion.entries.get(e.id)).content, files: (await window.snotion.attachments.list(e.id)).length }
    }), '만든 기록')
    t.ok('제목에 날짜를 적음', /^\d{4}-\d\d-\d\d 절차$/.test(made.title), made.title)
    t.eq('붙은 그림', made.files, 2)
    t.ok('번호 목록 둘', /^1\. !\[/.test(made.content) && /\n2\. !\[/.test(made.content), made.content.slice(0, 200))
    await until(() => drafts(A).length === 0, '초안 지우기')
    t.eq('만든 뒤에 남은 초안', drafts(A), [])
  })
}
