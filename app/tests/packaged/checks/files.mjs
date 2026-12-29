// 파일 속 글자 찾기: 설치한 앱에서 문서(pdfium.wasm)와 그림(모델)을 읽어 찾고, 끄면 뽑은 글이 지워진다. 글은 지어낸 것이다
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { until } from '../lib/apps.mjs'

export const title = '파일 속 글자 찾기'

/** 글 한 줄이 든 가장 작은 PDF */
function pdf(line) {
  const body = `BT /F1 18 Tf 40 100 Td (${line}) Tj ET`
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${body.length}>>stream\n${body}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
  let out = '%PDF-1.4\n'
  const at = objects.map((object, i) => { const o = out.length; out += `${i + 1} 0 obj${object}endobj\n`; return o })
  const xref = out.length
  const table = at.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  return `${out}xref\n0 6\n0000000000 65535 f \n${table}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`
}

/** 앱의 캔버스로 그린 글 두 줄의 PNG */
const draw = (w) => w.evaluate(async () => {
  const canvas = new OffscreenCanvas(640, 200)
  const g = canvas.getContext('2d')
  g.fillStyle = 'white'
  g.fillRect(0, 0, 640, 200)
  g.fillStyle = 'black'
  g.font = "24px 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
  g.fillText('설치본에서 읽는 그림', 32, 70)
  g.fillText('육각 볼트 M8 수량 1,250개', 32, 140)
  const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())
  let out = ''
  for (const b of bytes) out += String.fromCharCode(b)
  return btoa(out)
})

export default async function check(kit, t) {
  const A = kit.dir('a', { window: [1280, 680] })
  const files = kit.folder('files')
  const doc = join(files, 'packaged-check.pdf'), picture = join(files, '설치본_그림.png')
  const index = join(A, 'SearchText')
  await kit.run('new', A, async (w, s) => {
    writeFileSync(doc, pdf('Quarterly budget check'))
    writeFileSync(picture, Buffer.from(await draw(w), 'base64'))
    await w.evaluate(async (paths) => {
      const entry = await window.snotion.entries.create({ title: '자재 입고 점검', content: '첨부를 확인한다', entryDate: '2026-12-26' })
      await window.snotion.attachments.addFiles(entry.id, paths)
      await window.snotion.search.readFiles()
    }, [doc, picture])
    const state = () => w.evaluate(() => window.snotion.search.fileState())
    const read = await until(async () => { const x = await state(); return x.docs.total === 1 && x.images.total === 1 && !x.docs.left && !x.images.left && x }, '문서와 그림 읽기', 90_000, 300)
    t.eq('읽지 못한 파일', read.skipped.map((f) => `${f.fileName} ${f.why}`), [])
    const found = (text) => w.evaluate((q) => window.snotion.search.files({ text: q }).then((x) => x.hits.map((h) => `${h.fileName} ${h.at.place}`)), text)
    t.eq('PDF 속 말', await found('budget'), ['packaged-check.pdf page'])
    t.eq('그림 속 말', await found('볼트'), ['설치본_그림.png picture'])
    t.eq('밖으로 연 소켓', kit.sockets(s).outside, [])
    t.info('뽑은 글', readdirSync(index))
    await w.evaluate(() => window.snotion.settings.set('v5_file_search', 'off'))
    await until(() => !existsSync(index), '뽑은 글 지우기').catch(() => null)
    t.eq('끈 뒤의 SearchText', existsSync(index) ? readdirSync(index) : [], [])
    t.eq('끈 뒤의 찾기', await found('budget'), [])
  })
}
