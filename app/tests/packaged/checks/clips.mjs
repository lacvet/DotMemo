// 클립보드 모음: 처음에는 꺼져 있고, 켜 둔 앱이 스스로 끝나며, 다시 켜면 이어서 모으고, 끄면 폴더가 없어진다. 언제나 가짜 클립보드다(SNOTION_E2E)
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { until } from '../lib/apps.mjs'

export const title = '클립보드 모음과 종료'

const WATCH = /clips-watch\.html/
const watching = (s) => s.pages().some((p) => WATCH.test(p.url()))
const state = (w) => w.evaluate(() => window.snotion.clips.state())

export default async function check(kit, t) {
  const A = kit.dir('a')
  const folder = join(A, '.profile/Clips')
  /** 강제로 끝내기 전에 스스로 끝났는지. 끝나지 않으면 null이 온다 */
  const ends = async (s, name) => t.ok(`${name} 스스로 끝남`, (await s.stop()) !== null)

  const off = await kit.start('new', A)
  const first = await state(await off.main())
  t.eq('처음에는 꺼짐', [first.on, first.stored, watching(off), existsSync(folder)], [false, false, false, false])
  await ends(off, '끈 채')

  const on = await kit.start('new', A)
  const w = await on.main()
  await w.evaluate(() => window.snotion.clips.enable('7'))
  await until(() => watching(on), '숨은 알림 창')
  const now = await state(w)
  t.eq('켬', [now.on, now.files, now.period, existsSync(join(folder, 'on'))], [true, true, '7', true])
  t.eq('밖으로 연 소켓', kit.sockets(on).outside, [])
  await ends(on, '켠 채')

  const again = await kit.start('new', A)
  const x = await again.main()
  await until(() => watching(again), '다시 켠 뒤의 숨은 알림 창')
  t.ok('다시 켜면 이어서 모음', (await state(x)).on)
  await x.evaluate(() => window.snotion.clips.disable())
  t.eq('끄면', [(await state(x)).on, watching(again), existsSync(folder)], [false, false, false])
  await ends(again, '껐다가')
}
