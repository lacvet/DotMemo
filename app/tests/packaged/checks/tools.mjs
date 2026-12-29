// 도구: 예전 자료 열기, 그림 고쳐 저장하기, 회사 잠금 검사, 바깥 연결, 앞 버전과 맞추기, 되돌려 열기
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { enable, settle, titles } from '../lib/page.mjs'

export const title = '도구'
const png = (color) => `(async () => { const c = new OffscreenCanvas(320, 200), g = c.getContext('2d'); g.fillStyle = '${color}'; g.fillRect(0, 0, 320, 200); return new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()) })()`
const pictures = (d) => readdirSync(join(d, 'attachments'), { recursive: true }).map(String).filter((f) => f.normalize('NFC').endsWith('그림.png'))
  .map((f) => f.normalize('NFC').split('/').at(-1) + ' ' + createHash('sha256').update(readFileSync(join(d, 'attachments', f))).digest('hex').slice(0, 10)).sort()

export default async function check(kit, t) {
  const [A, B] = ['a', 'b'].map((x) => kit.dir(x, { window: [1280, 680], legacy: true }))
  const shared = kit.folder('shared')
  const { new: next, old } = kit.builds
  const theirs = `${old.version}에서 씀`
  let picture, mine

  await kit.run('new', A, async (w, s) => {
    const out = await w.evaluate(`(async () => { const s = window.snotion; const e = await s.entries.create({ title: '그림 있는 기록', content: '글' })
      const a = await s.attachments.addBytes(e.id, await ${png('#c33')}, '그림.png', 'image/png', null)
      const now = await s.attachments.image(a.id, e.id); const layers = new Uint8Array([1, 2, 3, 4])
      await s.attachments.replaceImage(a.id, e.id, await ${png('#36c')}, now.stamp, layers)
      const again = await s.attachments.image(a.id, e.id)
      return { version: (await s.app.info()).version, layers: again.layers && [...again.layers], changed: again.stamp !== now.stamp, blocked: await s.company.check() } })()`)
    t.eq('새 앱의 버전', out.version, next.version)
    t.eq('그림의 레이어', out.layers, [1, 2, 3, 4])
    t.ok('그림을 바꾸면 도장이 바뀜', out.changed)
    t.ok('회사 잠금 검사가 모두 통과', Object.values(out.blocked).length > 0 && Object.values(out.blocked).every((x) => x === true), out.blocked)
    await enable(w, shared)
    const net = kit.sockets(s)
    t.ok('소켓 검사가 시험의 연결은 본다', net.seen > 0, net.seen)
    t.eq('바깥으로 연 소켓', net.outside, [])
    t.eq('새 앱이 맞춤', await settle(w), ['ok', 0])
    picture = pictures(A)
    t.eq('고친 그림 파일 하나', picture.length, 1)
    mine = await titles(w)
    t.ok('예전 자료의 기록도 보임', mine.length > 1, mine)
  })
  await kit.run('old', B, async (w) => {
    await enable(w, shared)
    t.eq('앞 버전이 맞춤', await settle(w), ['ok', 0])
    await w.evaluate((title) => window.snotion.entries.create({ title, content: '글' }), theirs)
    t.eq('앞 버전이 쓴 뒤 맞춤', await settle(w), ['ok', 0])
    t.eq('앞 버전에 온 그림', pictures(B), picture)
    const got = await titles(w)
    t.ok('앞 버전에 온 기록', got.includes('그림 있는 기록') && got.includes(theirs), got)
    mine = got
  })
  await kit.run('new', A, async (w) => {
    t.eq('새 앱이 받음', await settle(w), ['ok', 0])
    t.eq('새 앱의 기록', await titles(w), mine)
    t.eq('새 앱의 그림', pictures(A), picture)
  })
  await kit.run('old', A, async (w) => {
    t.eq('앞 버전으로 되돌린 기록', await titles(w), mine)
    t.eq('앞 버전으로 되돌린 그림', pictures(A), picture)
  })
  await kit.run('new', A, async (w) => {
    t.eq('다시 새 앱의 기록', await titles(w), mine)
    t.eq('다시 새 앱의 그림', pictures(A), picture)
    t.info('캡처 단축키', await w.evaluate(async () => (await window.snotion.settings.all()).v5_tool_capture_key))
  })
}
