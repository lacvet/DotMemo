/** 회의록에 쓸 받아쓴 글: 기록의 .vtt 첨부를 시각이 붙은 줄로 잇는다 */
import { readFileSync } from 'node:fs'
import type { AiPart } from '../../../shared/ai'
import { isTranscriptName, readTranscript, recordingKey } from '../../../shared/tools/transcript'
import { voiceClock } from '../../../shared/tools/voice'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'

/** 녹음 하나에 글 하나. 두 컴퓨터가 따로 받아써 둘이면 꼭 같은 이름의 것을 쓴다. 이름에 날짜와 시각이 있어 이름 차례가 녹음한 차례다 */
function onePerRecording(list: readonly Attachment[]): Attachment[] {
  const found = new Map<string, Attachment>()
  for (const a of list.filter((x) => isTranscriptName(x.fileName))) {
    const key = recordingKey(a.fileName)
    if (!found.has(key) || a.fileName.length === `${key}.vtt`.length) found.set(key, a)
  }
  return [...found.keys()].sort().map((k) => found.get(k)!)
}

/** 줄마다 `[분:초] 말`. 녹음이 여럿이면 `[2/분:초]`처럼 몇 번째인지 앞에 적는다. 받아쓴 글이 없으면 null */
export function saidOf(core: Core, entry: { id: string; title: string; entryDate: string }): AiPart | null {
  const texts = onePerRecording(core.attachments.list(entry.id)).flatMap((a) => {
    const path = core.attachments.resolvePath(a.filePath, a.entryId)
    try {
      const lines = path === null ? [] : readTranscript(readFileSync(path, 'utf8')).lines
      return lines.length ? [lines] : []
    } catch {
      return []
    }
  })
  if (!texts.length) return null
  const text = texts
    .flatMap((lines, i) => lines.map((l) => `[${texts.length > 1 ? `${i + 1}/` : ''}${voiceClock(l.from)}] ${l.text.replace(/\s+/g, ' ')}`))
    .join('\n')
  return { entryId: entry.id, title: entry.title, text, date: entry.entryDate, said: true }
}
