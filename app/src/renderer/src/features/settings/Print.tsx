/** 인쇄. 화면 테마와 무관하게 흰 종이용 문서를 따로 그려 인쇄한다 */
import { tr } from '../../../../shared/i18n'
import { useEffect, useRef, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { api, type Entry } from '../../lib/api'
import { friendlyDate } from '../../lib/format'
import { toastError } from '../../lib/toast'
import { flushEditors, MarkdownView } from '../editor'
import { checkText } from '../privacy'
import s from './settings.module.css'

const usePrint = create<{ entry: Entry | null }>()(() => ({ entry: null }))
export async function printEntry(id: string): Promise<void> {
  await flushEditors()
  const entry = await api.entries.get(id)
  if (!entry) return
  const clean = await checkText(entry.title, [entry.title, entry.content], '인쇄')
  if (clean) usePrint.setState({ entry: { ...entry, title: clean(entry.title), content: clean(entry.content) } })
}
const settle = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
/** 그림과 비동기로 그리는 블록(수식, 다이어그램)이 자리 잡을 때까지 기다린다 */
async function ready(el: HTMLElement): Promise<void> {
  let size = -1
  for (let i = 0; i < 20; i++) {
    await settle(100)
    const images = [...el.querySelectorAll('img')]
    if (images.every((x) => x.complete) && el.innerHTML.length === size) return
    size = el.innerHTML.length
  }
}
export function PrintRoot(): ReactElement | null {
  const entry = usePrint((x) => x.entry)
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!entry) return
    void (async () => {
      await ready(el.current!)
      const title = document.title
      document.title = entry.title || tr('제목 없음') // PDF로 저장할 때의 파일 이름
      await api.window.print().finally(() => { document.title = title })
    })().catch(toastError).finally(() => usePrint.setState({ entry: null }))
  }, [entry])
  if (!entry) return null
  return createPortal(
    <div ref={el} className={s.printRoot} data-theme="notion-white">
      <h1 className={s.printTitle}>{entry.title || tr('제목 없음')}</h1>
      <div className={s.printMeta}>{[friendlyDate(entry.entryDate), ...entry.tags.map((t) => `#${t.name}`)].join('  ')}</div>
      <MarkdownView markdown={entry.content} entryId={entry.id} />
    </div>,
    document.body
  )
}
