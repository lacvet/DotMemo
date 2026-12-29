/** 편집 도구의 단축키 표. 설정의 '단축키 모음'에서 그 도구를 고를 때 읽는다. 표만 읽으므로 편집기의 작업자는 생기지 않는다 */
import { lazy, type ReactElement, Suspense } from 'react'
import type { Pack } from '../../../../../build/texts/packs'
import { loadTexts, useLang } from '../../lib/lang'
import { KeyTable } from './common/keys/KeyTable'
import type { KeyGroup } from './common/keys/model'

/** 표의 글은 그 도구의 묶음에 있어 함께 읽는다 */
const table = (tool: Pack, read: () => Promise<() => KeyGroup[]>): ReturnType<typeof lazy<(p: { q: string }) => ReactElement>> => lazy(async () => {
  const [groups] = await Promise.all([read(), loadTexts(tool)])
  return {
    default: function Keys({ q }: { q: string }) {
      useLang()
      return <KeyTable groups={groups()} q={q} />
    }
  }
})
const TABLES: Readonly<Record<string, ReturnType<typeof table>>> = {
  paint: table('paint', async () => (await import('./paint/shortcuts')).paintKeys),
  video: table('video', async () => (await import('./video/commands')).videoKeys)
}
export default function ToolKeys({ id, q }: { id: string; q: string }): ReactElement {
  const Table = TABLES[id]!
  return <Suspense fallback={null}><Table q={q} /></Suspense>
}
