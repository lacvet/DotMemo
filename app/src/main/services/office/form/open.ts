/** 양식을 읽어 빈칸을 찾는다 */
import { basename } from 'node:path'
import { blankKey } from '../../../../shared/form/names'
import type { FormBlank, FormInfo } from '../../../../shared/form/types'
import { FormRefused, LIMITS, type Part, readForm } from '../guard'
import { MARK_END, MARK_START, type Scan, scanPart } from './blanks'

export interface OpenForm {
  parts: Part[]
  modified: number
  /** 빈칸을 찾은 XML. 머리글, 본문, 바닥글의 차례다 */
  scans: { name: string; xml: string; scan: Scan }[]
  /** 본문의 글 폭(dxa) */
  width?: number
}
const ORDER = ['header', 'document', 'footer']
const SCANNED = /^word\/(header|document|footer)\d*\.xml$/

function textWidth(xml: string): number | undefined {
  const value = (tag: string, name: string): number => Number(new RegExp(`<w:${tag}\\b[^>]*?\\bw:${name}="(\\d+)"`).exec(xml)?.[1] ?? Number.NaN)
  const width = value('pgSz', 'w') - value('pgMar', 'left') - value('pgMar', 'right')
  return width > 0 ? width : undefined
}

export async function openForm(path: string): Promise<OpenForm> {
  const { parts, modified } = await readForm(path)
  const found = parts.flatMap((p) => {
    const kind = SCANNED.exec(p.name)?.[1]
    return kind ? [{ part: p, kind }] : []
  }).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.part.name.localeCompare(b.part.name, 'en', { numeric: true }))
  let total = 0
  const scans = found.map(({ part, kind }) => {
    // 양식에 번호표 글자가 있으면 우리 것과 섞이지 않게 뺀다
    const xml = part.data.toString('utf8').replaceAll(MARK_START, '').replaceAll(MARK_END, '')
    const scan = scanPart(xml, kind === 'document' ? 'body' : 'headfoot')
    total += scan.blanks.length
    if (total > LIMITS.blanks) throw new FormRefused('big')
    return { name: part.name, xml, scan }
  })
  const width = textWidth(scans.find((s) => s.name === 'word/document.xml')?.xml ?? '')
  return { parts, modified, scans, ...(width && { width }) }
}

/** 같은 이름은 하나로 묶는다. 차례는 처음 나온 대로다 */
export function formInfo(path: string, form: OpenForm): FormInfo {
  const blanks = new Map<string, FormBlank>()
  for (const { scan } of form.scans) {
    for (const b of scan.blanks) {
      const key = blankKey(b.name)
      const seen = blanks.get(key)
      if (seen) {
        seen.count++
        seen.plain &&= b.plain
      } else blanks.set(key, { name: b.name, count: 1, plain: b.plain, ...(b.list && { list: b.list, field: b.field }) })
    }
  }
  return { path, name: basename(path), modified: form.modified, blanks: [...blanks.values()] }
}
