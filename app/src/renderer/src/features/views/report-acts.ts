/** 보고서의 글을 복사하고, 파일로 저장하고, 기록으로 남긴다 */
import { tr } from '../../../../shared/i18n'
import { textSheet } from '../../../../shared/office/sheet'
import { useState } from 'react'
import { num } from '../../../../shared/i18n/dates'
import { api, type ExportFormat } from '../../lib/api'
import { localDate } from '../../lib/format'
import { useUi } from '../../lib/store'
import { saveSheet } from '../../lib/save-sheet'
import { toast, toastError } from '../../lib/toast'
import { flushEditors } from '../editor'
import { type AiReport, type MakeHow, openAi } from '../ai'
import { openCompanyForm } from '../forms'
import { checkNamedTable, checkTable, checkText } from '../privacy'
import { hasPictures } from './model/report'
import { tableClip } from './model/table-clip'

export interface ReportActs {
  copy(): void
  copyRaw(): void
  /** 칸으로 나누어 복사한다. 표로 만들 것이 있는 보고서에만 있다 */
  copyTable?(): void
  /** 같은 표를 Excel 파일로 저장한다 */
  fileTable?(): void
  keep(): void
  /** 회사 Word 양식의 빈칸에 채운다 */
  form(): void
  /** AI로 요약하거나 정리한다 */
  ai(): void
  /** Claude나 Codex에 요약을 시킬 지시와 글을 복사하고, 답을 받을 창을 연다 */
  askOut(): void
  file(f: ExportFormat): () => void
}

/** make는 밖으로 낼 글을, rows는 칸으로 나눈 표를 만든다. 지금 쓰던 기록을 먼저 저장해 마지막 내용까지 넣는다 */
export function useReportActs(title: string, span: { from: string; to: string }, make: (how?: MakeHow) => Promise<string>, rows?: () => Promise<string[][]>): { busy: boolean; acts: ReportActs } {
  const [busy, setBusy] = useState(false)
  const run = <T,>(from: () => Promise<T>, f: (x: T) => Promise<void>): void => {
    setBusy(true)
    void flushEditors().then(from).then(f).catch(toastError).finally(() => setBusy(false))
  }
  const act = (f: (md: string) => Promise<void>) => (): void => run(() => make(), f)
  /** 앱 밖으로 나가는 글은 개인정보로 보이는 번호가 있는지 먼저 확인한다. 기록으로 남기는 것은 앱 안이라 확인하지 않는다 */
  const send = (how: '복사' | '내보내기', f: (md: string) => Promise<void>) => act(async (md) => { const clean = await checkText(title, [md], how); if (clean) await f(clean(md)) })
  const report: AiReport = { title, make: (how) => flushEditors().then(() => make(how)) }
  return {
    busy,
    acts: {
      copy: send('복사', async (md) => { await api.clipboard.writeMarkdown(md); toast(hasPictures(md) ? tr('보고서를 복사했습니다. 그림은 이름만 들어갑니다. 그림까지 필요하면 Word로 저장하세요.') : tr('보고서를 복사했습니다. 메일이나 문서에 붙여 넣으세요.')) }),
      copyRaw: send('복사', async (md) => { await api.clipboard.write({ text: md }); toast(tr('보고서를 Markdown으로 복사했습니다.')) }),
      ...(rows && {
        copyTable: () => run(rows, async (all) => {
          const table = await checkTable(title, all, '복사')
          if (!table) return
          await api.clipboard.write(tableClip(table))
          toast(tr('{n}줄을 표로 복사했습니다. Excel에 붙여 넣으세요.', { n: num(table.length - 1) }))
        }),
        fileTable: () => run(rows, async (all) => {
          const table = await checkNamedTable(title, all, '내보내기')
          if (table) await saveSheet(textSheet(table.name, table.rows), table.name, tr('보고서를 저장했습니다.'))
        })
      }),
      ai: () => openAi({ report }),
      askOut: () => openAi({ report, copy: true }),
      form: () => openCompanyForm({ report: { title, ...span, make: () => make() } }),
      keep: act(async (content) => { const e = await api.entries.create({ title, content, entryDate: localDate() }); useUi.getState().openEntry(e.id) }),
      file: (f) => send('내보내기', async (md) => {
        const path = await api.exporter.saveMarkdownAs(md, f, title)
        if (path) toast(tr('보고서를 저장했습니다.'), { label: tr('폴더 열기'), run: () => void api.app.showInFolder(path).catch(toastError) })
      })
    }
  }
}
