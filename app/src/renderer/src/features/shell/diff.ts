/** 버전 비교. 줄 단위로 비교하고, 짝이 맞는 줄은 바뀐 낱말만 강조한다. */
import { diffLines, diffWordsWithSpace } from 'diff'

export interface DiffPart { text: string; hit: boolean }
export type DiffRow = { kind: 'same' | 'add' | 'del'; parts: DiffPart[] } | { kind: 'gap'; count: number }
export interface DiffResult { rows: DiffRow[]; added: number; removed: number }

const CONTEXT = 3
/** 이보다 긴 줄은 낱말 비교를 하지 않는다 (구버전과 같은 한도) */
const LONG = 500
const linesOf = (v: string): string[] => v.replace(/\r?\n$/, '').split(/\r?\n/)
const plain = (text: string): DiffPart[] => [{ text, hit: false }]

export function diffVersions(before: string, after: string): DiffResult {
  const changes = diffLines(before.replace(/\r\n/g, '\n'), after.replace(/\r\n/g, '\n'))
  const rows: DiffRow[] = []
  let added = 0
  let removed = 0
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i]!
    if (!c.added && !c.removed) {
      const lines = linesOf(c.value)
      const head = i === 0 ? 0 : CONTEXT
      const tail = i === changes.length - 1 ? 0 : CONTEXT
      const hidden = lines.length - head - tail
      if (hidden <= 1) for (const l of lines) rows.push({ kind: 'same', parts: plain(l) })
      else {
        for (const l of lines.slice(0, head)) rows.push({ kind: 'same', parts: plain(l) })
        rows.push({ kind: 'gap', count: hidden })
        for (const l of tail ? lines.slice(-tail) : []) rows.push({ kind: 'same', parts: plain(l) })
      }
      continue
    }
    const next = changes[i + 1]
    const del = c.removed ? linesOf(c.value) : []
    const add = c.added ? linesOf(c.value) : next?.added ? linesOf(next.value) : []
    if (c.removed && next?.added) i++
    removed += del.length
    added += add.length
    const pairs = Math.min(del.length, add.length)
    const words = Array.from({ length: pairs }, (_, n) => (del[n]!.length <= LONG && add[n]!.length <= LONG ? diffWordsWithSpace(del[n]!, add[n]!) : null))
    del.forEach((l, n) => rows.push({ kind: 'del', parts: words[n]?.filter((w) => !w.added).map((w) => ({ text: w.value, hit: !!w.removed })) ?? plain(l) }))
    add.forEach((l, n) => rows.push({ kind: 'add', parts: words[n]?.filter((w) => !w.removed).map((w) => ({ text: w.value, hit: !!w.added })) ?? plain(l) }))
  }
  return { rows, added, removed }
}
