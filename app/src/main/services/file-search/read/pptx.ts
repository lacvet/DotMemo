/** PowerPoint: 발표 차례대로 슬라이드와 발표자 메모 */
import { type Office, relId, withOffice } from './office'
import { placed, type Reader, ReadFailure } from './part'

async function lines(office: Office, name: string): Promise<string[]> {
  const found: string[] = []
  let text = ''
  let inText = false
  let skip = 0
  await office.xml(name, {
    open(tag, a) {
      // 슬라이드 번호와 날짜 칸은 글이 아니다
      if (skip) skip++
      else if (tag === 'Fallback' || (tag === 'fld' && /^(slidenum|datetime)/.test(a['type'] ?? ''))) skip = 1
      else if (tag === 't') inText = true
      else if (tag === 'br' || tag === 'tab') text += ' '
    },
    text(t) { if (inText && !skip) text += t },
    close(tag) {
      if (skip) skip--
      else if (tag === 't') inText = false
      else if (tag === 'p') {
        if (text.trim()) found.push(text.trim())
        text = ''
      }
    }
  })
  return found
}

/** presentation.xml의 sldId 차례가 발표 차례다. 파일 번호로 세지 않는다 */
async function order(office: Office): Promise<string[]> {
  const ids: string[] = []
  const has = await office.xml('ppt/presentation.xml', { open: (tag, a) => { if (tag === 'sldId') ids.push(relId(a)) } })
  if (!has) throw new ReadFailure('broken')
  const rels = await office.rels('ppt/presentation.xml')
  return ids.map((id) => rels.get(id)?.target ?? '')
}

export const readPptx: Reader = (file, out) =>
  withOffice(file, async (office) => {
    for (const [i, slide] of (await order(office)).entries()) {
      const emit = (place: 'slide' | 'memo', text: string[]): boolean => {
        const chunks = placed(out, { place, no: i + 1 })
        for (const line of text) if (!chunks.line(line)) return false
        return chunks.end()
      }
      if (!emit('slide', await lines(office, slide))) return
      const memo = [...(await office.rels(slide)).values()].find((r) => r.type.endsWith('/notesSlide'))
      if (memo && !emit('memo', await lines(office, memo.target))) return
    }
  })
