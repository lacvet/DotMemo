// 언어와 맞추기: 새 설치, 켠 채로 바꾸기, 바깥 연결, 언어가 다른 컴퓨터끼리와 앞 버전과 맞추기, 되돌려 열기, 백업
import { join } from 'node:path'
import { nap } from '../lib/apps.mjs'
import { atLeast } from '../lib/bundle.mjs'
import { backup, enable, restore, settle, version } from '../lib/page.mjs'

export const title = '언어와 맞추기'
const all = (w) => w.evaluate(async () => {
  const out = []
  for (const e of await window.snotion.entries.list({})) out.push([e.title, (await window.snotion.entries.get(e.id)).content])
  return out.sort()
})
// 화면에 보이는 줄대로 나누어야 해서 textContent가 아니라 innerText를 읽는다
// biome-ignore lint/performance/useDomNodeTextContent: 줄바꿈이 필요하다
const side = (w) => w.evaluate(() => [document.documentElement.lang, document.querySelector('nav')?.innerText.split('\n').slice(0, 5).join('/')])
const templates = (w) => w.evaluate(() => window.snotion.templates.list().then((x) => x.map((v) => v.name).sort()))
/** 오늘 일지를 만들고 한 줄을 적는다 */
const journal = async (w, line) => {
  await w.evaluate(async (line) => {
    const s = window.snotion
    await s.settings.setMany({ onboarding_completed: 'true', last_seen_version: '99.0.0' })
    const e = await s.entries.ensureToday()
    await s.entries.saveContent(e.id, e.content, e.content + line + '\n')
  }, line)
  return all(w)
}
/** 일지가 하나이고 적은 줄이 모두 한 번씩 있는지 */
const together = (t, name, got, lines) => t.ok(`${name}: 일지 하나에 ${lines.join(', ')}가 한 번씩`, got.length === 1 && lines.every((l) => got[0][1].split(l).length === 2), got)

export default async function check(kit, t) {
  const [A, B, K, O, R] = ['a', 'b', 'k', 'o', 'r'].map((x) => kit.dir(x))
  const shared = kit.folder('shared'), zip = join(kit.folder('zip'), 'b.zip')
  const { new: next, old } = kit.builds
  /** 앞 버전이 모르는 언어는 한국어로 보인다(5.22.0부터 다섯 언어) */
  const oldLang = atLeast(old.version, '5.22.0') ? 'vi' : 'ko'

  await kit.run('new', A, async (w, s) => {
    t.eq('새 앱의 버전', await version(w), next.version)
    const first = await side(w)
    t.eq('베트남어 컴퓨터의 처음 언어', first[0], 'vi')
    const nav = {}
    for (const l of ['en', 'ja', 'zh-Hans', 'ko', 'vi']) {
      await w.evaluate((l) => window.snotion.settings.set('v5_language', l), l)
      await w.waitForFunction((l) => document.documentElement.lang === l, l, { timeout: 5000 }).catch(() => {})
      await nap(250)
      const [lang, text] = await side(w)
      t.eq(`켠 채로 ${l}로 바꾸기`, lang, l)
      nav[l] = text
    }
    t.ok('다섯 언어의 사이드바가 서로 다름', new Set(Object.values(nav)).size === 5, nav)
    t.ok('한글은 한국어에만', /[가-힣]/.test(nav.ko) && ['en', 'ja', 'zh-Hans', 'vi'].every((l) => !/[가-힣]/.test(nav[l])), nav)
    const net = kit.sockets(s)
    t.ok('소켓 검사가 시험의 연결은 본다', net.seen > 0, net.seen)
    t.eq('바깥으로 연 소켓', net.outside, [])
    await journal(w, 'Dong mot')
    await enable(w, shared)
    t.eq('베트남어 컴퓨터가 맞춤', await settle(w), ['ok', 0])
  }, { lang: 'vi-VN' })

  await kit.run('old', O, async (w) => {
    await journal(w, 'han jul')
    await enable(w, shared)
    t.eq('앞 버전(한국어)이 맞춤', await settle(w), ['ok', 0])
    together(t, '앞 버전이 받음', await all(w), ['Dong mot', 'han jul'])
  }, { lang: 'ko-KR' })

  await kit.run('new', K, async (w) => {
    await w.evaluate(() => window.snotion.settings.setMany({ onboarding_completed: 'true' }))
    await enable(w, shared)
    t.eq('새 앱(한국어)이 맞춤', await settle(w), ['ok', 0])
    t.eq('한국어 컴퓨터의 언어', (await side(w))[0], 'ko')
    together(t, '새 앱(한국어)이 받음', await all(w), ['Dong mot', 'han jul'])
  }, { lang: 'ko-KR' })

  await kit.run('new', B, async (w) => {
    await journal(w, 'ichi gyou')
    await enable(w, shared)
    t.eq('일본어 컴퓨터가 맞춤', await settle(w), ['ok', 0])
    together(t, '일본어 컴퓨터', await all(w), ['Dong mot', 'han jul', 'ichi gyou'])
    t.eq('일본어 컴퓨터의 언어', (await side(w))[0], 'ja')
  }, { lang: 'ja-JP' })

  let written, names
  await kit.run('new', A, async (w) => {
    t.eq('다시 켠 베트남어 컴퓨터가 맞춤', await settle(w), ['ok', 0])
    written = await all(w)
    together(t, '베트남어 컴퓨터', written, ['Dong mot', 'han jul', 'ichi gyou'])
    t.eq('다시 켠 뒤 언어', (await side(w))[0], 'vi')
    t.ok('백업 파일이 만들어짐', (await backup(w, zip))?.size > 0)
    names = await templates(w)
  }, { lang: 'vi-VN' })

  await kit.run('old', A, async (w) => {
    t.eq(`앞 버전으로 되돌린 화면 언어`, (await side(w))[0], oldLang)
    t.eq('되돌려 맞춤', await settle(w), ['ok', 0])
    t.eq('되돌려도 글이 그대로', await all(w), written)
    t.eq('되돌려도 템플릿 수가 그대로', (await templates(w)).length, names.length)
  }, { lang: 'vi-VN' })

  await kit.run('new', A, async (w) => {
    t.eq('다시 새 앱의 언어', (await side(w))[0], 'vi')
    t.eq('다시 새 앱이 맞춤', await settle(w), ['ok', 0])
    t.eq('다시 새 앱의 글', await all(w), written)
    t.eq('다시 새 앱의 템플릿 이름', await templates(w), names)
  }, { lang: 'vi-VN' })

  await kit.run('new', R, (w) => restore(w, zip), { lang: 'en-US' })
  await kit.run('new', R, async (w) => {
    t.eq('영어 컴퓨터에 되살리면 백업의 언어가 따라옴', (await side(w))[0], 'vi')
    t.eq('되살린 글', await all(w), written)
  }, { lang: 'en-US' })
}
