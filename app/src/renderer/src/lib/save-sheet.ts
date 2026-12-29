/** 표 하나를 Excel 파일로 저장하고 알린다. 저장 위치를 고르지 않으면 아무것도 알리지 않는다 */
import { sentences, tr } from '../../../shared/i18n'
import { num } from '../../../shared/i18n/dates'
import { cutCount, type SheetOut } from '../../../shared/office/sheet'
import { api } from './api'
import { toast, toastError } from './toast'

export async function saveSheet(sheet: SheetOut, fileName: string, done: string): Promise<void> {
  const path = await api.exporter.saveXlsx(sheet, fileName)
  if (!path) return
  const cut = cutCount(sheet)
  const text = sentences(done, cut && tr('한 칸에 32,767자까지만 담겨 {n}칸을 잘라 넣었습니다.', { n: num(cut) }))
  toast(text, { label: tr('폴더 열기'), run: () => void api.app.showInFolder(path).catch(toastError) })
}
