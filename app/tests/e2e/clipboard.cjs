// 화면 시험의 앱은 언제나 메모리 클립보드를 쓴다. 쓰는 사람의 클립보드를 읽지도 바꾸지도 않는다.
// 앱보다 먼저 읽힌다(launch.ts의 -r). 시험에서만 쓰고 앱에는 들어가지 않는다
const { clipboard, ClipboardItem } = require('electron')
let held = []
/** 진짜처럼 어느 형식이든 Blob으로 돌려준다 */
const blobbed = async (item) => {
  const got = await Promise.all(item.types.map(async (type) => {
    const v = await item.getType(type)
    return [type, typeof v === 'string' ? new Blob([v], { type }) : v]
  }))
  const by = new Map(got)
  return { types: got.map(([type]) => type), getType: async (type) => by.get(type) }
}
const write = async (items) => { held = await Promise.all(items.map(blobbed)) }
const fake = {
  write,
  writeText: (text) => write([new ClipboardItem({ 'text/plain': String(text) })]),
  read: async () => held,
  readText: async () => (await held.find((i) => i.types.includes('text/plain'))?.getType('text/plain'))?.text() ?? '',
  has: async (type) => held.some((i) => i.types.includes(type)),
  clear: () => { held = [] }
}
// 진짜 클립보드의 읽기와 알림을 보는 때(SNOTION_REAL_CLIPS=1)에도 바꾸지는 않는다
const reads = process.env.SNOTION_REAL_CLIPS === '1' ? ['read', 'has'] : []
for (const [name, fn] of Object.entries(fake)) if (!reads.includes(name)) clipboard[name] = fn
globalThis.__testClipboard = true
