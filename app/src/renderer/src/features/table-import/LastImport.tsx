/** '문서 파일' 아래: 앱을 켠 뒤 마지막으로 가져온 표와 되돌리기 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Undo2 } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { tr } from '../../../../shared/i18n'
import type { TableUndone } from '../../../../shared/tables'
import { api } from '../../lib/api'
import { toastError } from '../../lib/toast'
import { Button } from '../../ui'
import { flushEditors } from '../editor'
import { undoneText } from './Done'
import s from './table-import.module.css'

export default function LastImport(): ReactElement | null {
  const client = useQueryClient()
  const { data: last } = useQuery({ queryKey: ['lastTableImport'], queryFn: () => api.tables.last(), staleTime: 0, gcTime: 0 })
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<TableUndone | null>(null)
  if (result) return <div className={s.last} role="status"><span>{[tr('되돌렸습니다'), ...undoneText(result)].join(' · ')}</span></div>
  if (!last) return null
  const undo = async (): Promise<void> => {
    setBusy(true)
    try {
      // 고치던 글이 저장돼야 고친 기록으로 알아본다
      await flushEditors()
      setResult(await api.tables.undo(last.undo))
      await client.invalidateQueries({ queryKey: ['lastTableImport'] })
    } catch (e) {
      toastError(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={s.last}>
      <span>{tr('마지막으로 가져온 표: {name}, 기록 {n}개', { name: last.file, n: last.entries })}</span>
      <Button icon={Undo2} disabled={busy} onClick={() => void undo()}>{tr('되돌리기')}</Button>
    </div>
  )
}
