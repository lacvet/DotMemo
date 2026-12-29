/** 기록 속 표 하나를 Excel 파일로 저장한다. 처음 저장할 때 불러온다 */
import { getTextBetween, getTextSerializersFromSchema } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { TableMap } from '@tiptap/pm/tables'
import { tr } from '../../../../shared/i18n'
import { textSheet } from '../../../../shared/office/sheet'
import { api } from '../../lib/api'
import { saveSheet } from '../../lib/save-sheet'
import { checkNamedTable } from '../privacy'

/** 표의 글을 줄과 칸으로. 여러 줄과 여러 칸을 합친 칸은 왼쪽 위에만 글을 둔다 */
export function tableText(table: PMNode): string[][] {
  const textSerializers = { ...getTextSerializersFromSchema(table.type.schema), wikiLink: ({ node }: { node: PMNode }) => String(node.attrs['title']) }
  const map = TableMap.get(table)
  const seen = new Set<number>()
  const cell = (pos: number): string => {
    if (seen.has(pos)) return ''
    seen.add(pos)
    const node = table.nodeAt(pos)!
    return getTextBetween(node, { from: 0, to: node.content.size }, { blockSeparator: '\n', textSerializers }).trim()
  }
  return Array.from({ length: map.height }, (_, r) => Array.from({ length: map.width }, (_, c) => cell(map.map[r * map.width + c]!)))
}

export async function saveTable(table: PMNode, entryId: string): Promise<void> {
  const title = (await api.entries.get(entryId))?.title || tr('표')
  const clean = await checkNamedTable(title, tableText(table), '내보내기')
  if (clean) await saveSheet(textSheet(clean.name, clean.rows), clean.name, tr('표를 Excel 파일로 저장했습니다.'))
}
