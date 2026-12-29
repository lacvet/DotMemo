/** 컴퓨터의 문서 파일을 기록으로 바로 연다 */
import { api, type OpenedFile } from '../../lib/api'
import { useUi } from '../../lib/store'
import { toast, toastError, useToasts } from '../../lib/toast'
import { flushEditors } from '../editor'
import { titleOf, trashEntries, updateLinks } from './actions'
import { AGENT_EDIT } from '../../../../shared/agent-guide'
import { tr } from '../../../../shared/i18n'
import { confirm } from '../../ui'

/** 한꺼번에 많이 열어도 탭은 이만큼만 만든다 */
const MAX_TABS = 10
const TYPES = ['md', 'markdown', 'txt']

/** 탐색기나 Finder에서 연 파일. 여러 창이 함께 불러도 한 창만 받는다 */
export const openWaitingFiles = async (): Promise<void> => openFiles(await api.app.takeOpenedFiles())
export const pickAndOpenFiles = async (): Promise<void> => openFiles(await api.app.pickFile({ title: tr('열 문서 파일을 고르세요'), extensions: TYPES, multiple: true }))

/** AI 도구가 넣은 것을 되돌린다. 새로 만든 기록은 휴지통에 넣고, 일지는 더한 글만 빼고, 고친 기록은 앞의 값으로 되돌린다 */
async function undoFiles(added: readonly OpenedFile[]): Promise<void> {
  await flushEditors()
  const kept: string[] = []
  let edited = false
  // 같은 일지에 여러 번 더했으면 나중 것부터 뺀다
  for (const { undo } of added.toReversed()) {
    for (const id of undo?.views ?? []) await api.views.remove(id)
    for (const id of undo?.reminders ?? []) await api.reminders.remove(id)
    if (undo?.carry) kept.push(...(await api.tasks.undoCarry(undo.carry)))
    if (undo?.edit) {
      const { id, before, after } = undo.edit
      if (!(await api.exporter.undoEdit(undo.edit))) edited = true
      else if (before.title !== undefined) await updateLinks(id, after.title!, before.title)
    }
  }
  const made = added.filter((r) => r.id && r.kind !== 'journal' && r.kind !== 'edit').map((r) => r.id)
  if (made.length) await trashEntries(made)
  if (kept.length) toast(tr('그 뒤에 일지를 고쳐서 되돌리지 않았습니다.'))
  if (edited) toast(tr('그 뒤에 기록을 고쳐서 되돌리지 않았습니다. 앞의 글은 버전 기록에 있습니다.'))
}

/** AI 도구가 처음으로 있는 기록을 찾거나 고치려 할 때 묻는다. 허락하면 같은 파일을 이어서 처리한다 */
async function askToEdit(paths: readonly string[]): Promise<void> {
  const ok = await confirm({
    title: tr('AI 도구가 기록을 찾고 고치게 할까요?'), confirmLabel: tr('허락'),
    message: tr('이 컴퓨터의 AI 도구(Claude Code, Codex 등)가 제목이나 날짜로 기록을 찾아 읽고, 시킨 대로 고치려고 합니다. 읽은 글은 그 AI의 서버로 갈 수 있습니다. 고치기 전의 글은 버전 기록에 남고, ‘보내지 않을 태그’가 붙은 기록은 넘기지 않습니다. 설정 → AI에서 언제든 끌 수 있습니다.')
  })
  if (!ok) return
  await api.settings.set(AGENT_EDIT, 'true')
  await openFiles(paths)
}

const many = (added: readonly OpenedFile[]): string =>
  added.some((r) => r.kind === 'edit') ? tr('AI 도구가 {n}건을 넣거나 고쳤습니다.', { n: added.length }) : tr('AI 도구가 {n}건을 넣었습니다.', { n: added.length })

async function openFiles(paths: readonly string[]): Promise<void> {
  // 열어 둔 일지의 고친 글을 먼저 저장해야 덧붙인 글과 부딪치지 않는다
  if (paths.length) await Promise.all([flushEditors(), api.window.saveAll()]).catch(toastError)
  const opened: OpenedFile[] = []
  const problems: string[] = []
  const asked: string[] = []
  for (const path of paths) {
    try {
      const r = await api.exporter.openFile(path)
      if (r.ask) { asked.push(path); continue }
      opened.push(r)
      problems.push(...r.warnings)
    } catch (e) {
      problems.push(`${path.split(/[\\/]/).at(-1)}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  for (const r of opened.filter((x) => x.id).slice(0, MAX_TABS)) useUi.getState().openEntry(r.id, { newTab: true })
  const added = opened.filter((r) => r.isNew)
  const undo = { label: tr('실행 취소'), run: () => void undoFiles(added).catch(toastError) }
  const said = opened.flatMap((r) => r.said ?? [])
  if (said.length && said.length === opened.length) toast(said.length > 3 ? many(added) : said.join('\n'), added.length ? undo : undefined)
  else if (added.length) toast(added.length === 1 ? tr('‘{title}’의 내용을 새 기록으로 가져왔습니다. 원본 파일은 바뀌지 않습니다.', { title: titleOf(added[0]!.title) }) : tr('파일 {n}개의 내용을 새 기록으로 가져왔습니다. 원본 파일은 바뀌지 않습니다.', { n: added.length }), undo)
  else if (opened.length) toast(tr('전에 가져온 기록을 열었습니다.'))
  if (problems.length) useToasts.getState().push({ kind: 'error', message: problems.slice(0, 3).join('\n') + (problems.length > 3 ? `\n${tr('외 {n}건', { n: problems.length - 3 })}` : '') })
  for (const { undo } of added) if (undo?.edit?.before.title !== undefined) await updateLinks(undo.edit.id, undo.edit.before.title, undo.edit.after.title!)
  if (asked.length) await askToEdit(asked)
}
