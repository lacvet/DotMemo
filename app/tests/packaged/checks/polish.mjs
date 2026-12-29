// 5.28.0: 앞 버전 자료를 열었다가 앞 버전으로 되돌려 열기, 쌓인 같은 탭 줄이기, 지우는 확인 창에서 Enter를 누르고 있기
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { nap, until } from '../lib/apps.mjs'
import { atLeast } from '../lib/bundle.mjs'
import { version } from '../lib/page.mjs'

export const title = '탭과 확인 창'
const BODIES = ['첫 줄  \r\n- [ ] 남은 일 >2027-01-05\r\n끝', '## 결정 사항\n- 색은 두 가지\n\n', '짧은 글']
const NAMES = ['설계 메모', '주간 회의', '지울 기록']
/** 켜고 끄며 바뀌는 설정과, 5.29.0이 저장한 검색을 옮겼다고 적는 표시. 나머지는 그대로여야 한다 */
const MOVING = ['v5_tabs', 'recent_entry_ids', 'v5_sidebar', 'v5_saved_searches']

const snapshot = (w) => w.evaluate(async (moving) => {
  const s = window.snotion
  const list = await s.entries.list({ archived: 'include' })
  const entries = await Promise.all(list.map((e) => s.entries.get(e.id).then((x) => [x.title, x.content])))
  const settings = Object.entries(await s.settings.all()).filter(([k]) => !moving.includes(k)).sort()
  return { entries: entries.sort((a, b) => a[0].localeCompare(b[0])), settings }
}, MOVING)
/** 탭 띠에 보이는 것. 보고 있는 탭은 앞에 * */
async function tabs(w) {
  const tab = w.getByRole('tablist', { name: '열린 탭' }).getByRole('tab')
  await tab.first().waitFor()
  await nap(600)
  return tab.evaluateAll((all) => all.map((e) => `${e.getAttribute('aria-selected') === 'true' ? '*' : ''}${e.getAttribute('aria-label') ?? e.textContent.trim()}`))
}
/** 5.27.0이 저장하는 모양 그대로. 같은 기록의 탭이 쌓여 있다 */
function pile(dataDir, [a, b, c]) {
  const tab = (id, entry, pinned = false) => ({ id, history: [{ type: 'entry', id: entry }], index: 0, pinned })
  const list = [tab('p', b, true), tab('1', b), tab('2', a), tab('3', b), tab('4', b), tab('5', c), tab('6', c)]
  const db = new DatabaseSync(join(dataDir, 'snotion.db'))
  db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)').run('v5_tabs', JSON.stringify({ v: 1, tabs: list, activeTab: '3', split: null }))
  db.close()
}
/** from에서 Enter를 누른 채로 둔다. 창이 뜨고 되풀이되는 Enter가 가도 지워지지 않아야 한다 */
async function hold(w, from) {
  await from.focus()
  await w.keyboard.down('Enter')
  const ask = w.getByRole('dialog').last()
  await ask.waitFor()
  for (let i = 0; i < 6; i++) {
    await w.keyboard.down('Enter')
    await nap(80)
  }
  await w.keyboard.up('Enter')
  await nap(400)
  const got = { open: await ask.isVisible(), focus: await w.evaluate(() => document.activeElement?.textContent) }
  await w.keyboard.press('Escape')
  await ask.waitFor({ state: 'hidden' })
  return got
}

export default async function check(kit, t) {
  if (!atLeast(kit.builds.new.version, '5.28.0')) return t.skip(`새 앱이 ${kit.builds.new.version}입니다. 5.28.0부터 봅니다`)
  const A = kit.dir('a')
  let ids, before

  await kit.run('old', A, async (w) => {
    ids = await w.evaluate(async ([names, bodies]) => {
      const s = window.snotion
      await s.settings.setMany({ onboarding_completed: 'true', startup_entry_behavior: 'none' })
      const got = []
      for (const [i, title] of names.entries()) got.push((await s.entries.create({ title, content: bodies[i], entryDate: '2026-12-01' })).id)
      return got
    }, [NAMES, BODIES])
    before = await snapshot(w)
  })
  pile(A, ids)

  const piled = await kit.run('old', A, tabs)
  const merged = [NAMES[1], NAMES[0], `*${NAMES[1]}`, NAMES[2]]
  // 같은 탭은 5.28.0부터 하나로 줄인다
  if (atLeast(kit.builds.old.version, '5.28.0')) t.eq('앞 버전도 같은 탭을 하나로 줄인다', piled, merged)
  else t.eq('앞 버전은 쌓인 탭 일곱을 그대로 연다', piled.length, 7)

  await kit.run('new', A, async (w, s) => {
    t.eq('새 앱의 버전', await version(w), kit.builds.new.version)
    t.eq('고정한 것은 남고 같은 탭은 하나', await tabs(w), merged)
    t.eq('새 앱이 연 기록과 설정', await snapshot(w), before)
    await w.getByRole('tree').getByRole('treeitem', { name: NAMES[0], exact: true }).click().catch(async () => {
      await w.getByRole('tablist', { name: '열린 탭' }).getByRole('tab').nth(1).click()
    })
    t.eq('탭 수는 늘지 않는다', (await tabs(w)).length, 4)
    await w.getByRole('tablist', { name: '열린 탭' }).getByRole('tab').nth(2).click()
    await nap(1000)
    t.eq('바깥으로 연 소켓', kit.sockets(s).outside, [])
  })

  await kit.run('old', A, async (w) => {
    t.eq('앞 버전으로 다시 연 탭', await tabs(w), merged)
    t.eq('앞 버전으로 다시 연 기록과 설정', await snapshot(w), before)
  })
  await kit.run('new', A, async (w) => {
    t.eq('다시 연 새 앱의 탭', await tabs(w), merged)
    t.eq('다시 연 새 앱의 기록과 설정', await snapshot(w), before)

    const gone = ids[2]
    await w.evaluate((id) => window.snotion.entries.remove([id]), gone)
    await w.getByRole('button', { name: '휴지통', exact: true }).click()
    const row = w.locator(`[data-trash-id="${gone}"]`)
    const kept = () => w.evaluate((id) => window.snotion.entries.get(id).then((e) => !!e), gone)
    for (const [name, button] of [['영구 삭제', row.getByRole('button', { name: '영구 삭제' })], ['휴지통 비우기', w.getByRole('button', { name: '비우기', exact: true })]]) {
      await until(() => button.isVisible(), `${name} 단추`, 10_000)
      t.eq(`${name}: Enter를 누르고 있어도 창이 남고 초점은 취소`, await hold(w, button), { open: true, focus: '취소' })
      t.eq(`${name}: 지워지지 않음`, await kept(), true)
    }
  })
}
