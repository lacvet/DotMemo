/** 가져오기 창에 끌어 놓은 파일을 나눈다 */
export const DOC_TYPES = ['md', 'markdown', 'txt', 'csv', 'html', 'htm', 'tsv', 'xlsx', 'xlsm']
export interface Dropped {
  /** 문서로 가져올 파일. 비어 있으면 DotMemo 데이터로 살펴본다 */
  docs: string[]
  data: string | null
  /** 문서와 함께 놓았지만 가져올 수 없는 것의 수 */
  skipped: number
  /** 다른 앱의 자료로 살펴볼 것(ENEX, JEX) */
  apps?: string[]
}
export function sortDropped(paths: readonly string[]): Dropped {
  const apps = paths.filter((p) => /\.(enex|jex)$/i.test(p))
  if (apps.length) return { docs: [], data: null, skipped: paths.length - apps.length, apps }
  const docs = paths.filter((p) => DOC_TYPES.includes(/\.([^./\\]+)$/.exec(p)?.[1]?.toLowerCase() ?? ''))
  return { docs, data: docs.length ? null : (paths[0] ?? null), skipped: docs.length ? paths.length - docs.length : 0 }
}

const TABLE = /\.(xlsx|xlsm|csv|tsv)$/i
const BOOK = /\.(xlsx|xlsm)$/i
/** 표 하나만 고르면 표 가져오기로 넘긴다. 여럿이면 Excel은 빼고(books) 나머지를 지금처럼 가져온다 */
export function splitDocs(docs: readonly string[]): { table: string | null; docs: string[]; books: number } {
  if (docs.length === 1 && TABLE.test(docs[0]!)) return { table: docs[0]!, docs: [], books: 0 }
  const rest = docs.filter((p) => !BOOK.test(p))
  return { table: null, docs: rest, books: docs.length - rest.length }
}
