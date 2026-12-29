/** 컴퓨터의 문서 파일을 기록으로 바로 연다 */
import { api, type OpenedFile } from '../../lib/api'
import { useUi } from '../../lib/store'
import { toast, useToasts } from '../../lib/toast'
import { titleOf, trashEntries } from './actions'
import { tr } from '../../../../shared/i18n'

/** 한꺼번에 많이 열어도 탭은 이만큼만 만든다 */
const MAX_TABS = 10
const TYPES = ['md', 'markdown', 'txt']

/** 탐색기나 Finder에서 연 파일. 여러 창이 함께 불러도 한 창만 받는다 */
export const openWaitingFiles = async (): Promise<void> => openFiles(await api.app.takeOpenedFiles())
export const pickAndOpenFiles = async (): Promise<void> => openFiles(await api.app.pickFile({ title: tr('열 문서 파일을 고르세요'), extensions: TYPES, multiple: true }))

async function openFiles(paths: readonly string[]): Promise<void> {
  const opened: OpenedFile[] = []
  const problems: string[] = []
  for (const path of paths) {
    try {
      const r = await api.exporter.openFile(path)
      opened.push(r)
      problems.push(...r.warnings)
    } catch (e) {
      problems.push(`${path.split(/[\\/]/).at(-1)}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  for (const r of opened.slice(0, MAX_TABS)) useUi.getState().openEntry(r.id, { newTab: true })
  const added = opened.filter((r) => r.isNew)
  if (added.length) toast(added.length === 1 ? tr('‘{title}’의 내용을 새 기록으로 가져왔습니다. 원본 파일은 바뀌지 않습니다.', { title: titleOf(added[0]!.title) }) : tr('파일 {n}개의 내용을 새 기록으로 가져왔습니다. 원본 파일은 바뀌지 않습니다.', { n: added.length }), { label: tr('실행 취소'), run: () => void trashEntries(added.map((r) => r.id)) })
  else if (opened.length) toast(tr('전에 가져온 기록을 열었습니다.'))
  if (problems.length) useToasts.getState().push({ kind: 'error', message: problems.slice(0, 3).join('\n') + (problems.length > 3 ? `\n${tr('외 {n}건', { n: problems.length - 3 })}` : '') })
}
