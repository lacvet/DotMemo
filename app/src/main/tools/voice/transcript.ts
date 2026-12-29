/** 녹음과 받아쓴 글(.vtt 첨부)의 짝. 새 표 없이 파일 이름으로 잇는다(계획 7절) */
import { readFileSync } from 'node:fs'
import { isTranscriptName, recordingKey, transcriptName } from '../../../shared/tools/transcript'
import { type Voice, voiceTime } from '../../../shared/tools/voice'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'

const same = (a: string, b: string): boolean => a.localeCompare(b, 'en', { sensitivity: 'accent' }) === 0
const stem = (name: string): string => name.replace(/\.[^.]*$/, '').toLowerCase()

/**
 * 같은 기록에서 확장자만 다른 이름이 짝이다. 꼭 같은 이름이 없고 뒤에 글자가 붙은 것이 하나뿐이면 그것을 쓴다
 * (두 컴퓨터가 따로 받아쓰면 받은 것에 글자가 붙는다). 다른 녹음의 이름과 꼭 같은 것은 그 녹음의 글이다
 */
export function pairOf(list: readonly Attachment[], voiceName: string): Attachment | null {
  const texts = list.filter((a) => isTranscriptName(a.fileName))
  const exact = texts.find((a) => same(a.fileName, transcriptName(voiceName)))
  if (exact) return exact
  const base = stem(voiceName)
  const others = new Set(list.filter((a) => /\.m4a$/i.test(a.fileName) && !same(a.fileName, voiceName)).map((a) => stem(a.fileName)))
  const more = texts.filter((a) => {
    const own = stem(a.fileName)
    return own.startsWith(base) && /^[ _(.]/.test(own.slice(base.length)) && !others.has(own)
  })
  return more.length === 1 ? more[0]! : null
}

/** 이 녹음에서 나온 글 모두. 다른 컴퓨터가 따로 받아써 둘인 것까지다. 지울 때 쓴다 */
export function textsOf(list: readonly Attachment[], voiceName: string): Attachment[] {
  const key = recordingKey(voiceName)
  const others = new Set(list.filter((a) => /\.m4a$/i.test(a.fileName) && !same(a.fileName, voiceName)).map((a) => stem(a.fileName)))
  return list.filter((a) => isTranscriptName(a.fileName) && recordingKey(a.fileName) === key && !others.has(stem(a.fileName)))
}

/** 소리 첨부도 보이는 녹음도 없이 글만 있는 것. 녹음 하나에 하나씩, 꼭 같은 이름이 있으면 그것이다. shown: 이미 보이는 녹음의 파일 이름 */
export function textOnly(list: readonly Attachment[], shown: readonly string[]): Voice[] {
  const taken = new Set(shown.map(recordingKey))
  const found = new Map<string, Attachment>()
  for (const a of list) {
    if (!isTranscriptName(a.fileName) || taken.has(recordingKey(a.fileName))) continue
    const exact = a.fileName.length === 'voice_00000000_000000_00000000.vtt'.length
    if (exact || !found.has(recordingKey(a.fileName))) found.set(recordingKey(a.fileName), a)
  }
  return [...found.values()].map((a) => ({
    id: a.id, name: a.fileName.replace(/\.vtt$/i, '.m4a'), startedAt: voiceTime(a.fileName), duration: 0, bytes: 0, url: null, levels: null, transcript: a.id
  }))
}

/** 받아쓴 글을 녹음 곁에 둔다. 앞의 글은 첨부 휴지통에 30일 남는다. 같은 글이면 그대로 둔다 */
export function keepTranscript(core: Core, entryId: string, voiceName: string, text: string): Attachment {
  const list = core.attachments.list(entryId)
  const had = pairOf(list, voiceName)
  const bytes = Buffer.from(text)
  if (had) {
    const path = core.attachments.resolvePath(had.filePath, entryId)
    if (path && had.fileSize === bytes.length && readFileSync(path).equals(bytes)) return had
  }
  const undo = had && core.attachments.remove(had.id)
  try {
    return core.attachments.addBytes(entryId, bytes, transcriptName(voiceName), 'text/vtt')
  } catch (e) {
    // 새 글을 두지 못하면 다 된 앞의 글을 되돌린다
    if (undo) core.attachments.undoRemove(undo)
    throw e
  }
}
