/** 첨부 파일 묶음 다음의 ‘녹음에서 비슷한 말 찾기’ 줄과, 누른 뒤의 ‘비슷한 말’ 묶음. 받아쓴 글이 있을 때만 */
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { tr } from '../../../../shared/i18n'
import type { FileHit, SearchQuery } from '../../../../shared/types'
import { api } from '../../lib/api'
import { useFiles } from '../files'
import type { OpenEvent } from './actions'
import { fileItems, type Item } from './PaletteList'

/** 세 글자부터 비슷한 말도 찾는다 */
const LEAST = 3

export function useNearVoice(request: SearchQuery, active: boolean, open: (e: OpenEvent, hit: FileHit, said: string) => void): Item[] {
  const long = active && [...request.text.replace(/\s/g, '')].length >= LEAST
  const { data: heard } = useQuery({ queryKey: ['attachments', 'voice', 'size', null], queryFn: () => api.entries.voiceSize(null), enabled: long })
  const [asked, setAsked] = useState<string | null>(null)
  const on = long && !!heard?.texts
  const looking = on && asked === request.text
  const files = useFiles({ ...request, near: true }, looking)
  if (!on) return []
  if (!looking)
    return [
      {
        key: 'near',
        group: tr('첨부 파일@@묶음'),
        mark: { icon: Search },
        title: tr('녹음에서 비슷한 말 찾기'),
        detail: tr('틀리게 받아쓴 말까지 찾습니다'),
        run: () => setAsked(request.text)
      }
    ]
  // 비슷한 말의 보기 창은 받아쓴 글에 적힌 그대로의 말로 자리를 찾는다
  const found = fileItems(files, tr('비슷한 말'), false, (e, hit) => open(e, hit, hit.at.terms[0] ?? request.text))
  if (found.length || files.pending) return found
  return [
    {
      key: 'near-none',
      group: tr('비슷한 말'),
      mark: { icon: Search },
      title: tr('받아쓴 글에는 없습니다'),
      detail: tr('틀리게 받아썼을 수 있으니 다른 낱말로도 찾아보세요.'),
      run: () => {}
    }
  ]
}
