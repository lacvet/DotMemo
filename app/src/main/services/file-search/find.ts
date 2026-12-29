/** 찾기 호출. 첨부가 지금 가리키는 파일은 여기서 본다(첨부 폴더 밖을 가리키는 것은 없는 것으로 친다) */
import { statSync } from 'node:fs'
import type { SNotionApi } from '../../../shared/api'
import { tr } from '../../../shared/i18n'
import { monthDay } from '../../../shared/i18n/dates'
import { localDate } from '../../../shared/text'
import { isTranscriptName } from '../../../shared/tools/transcript'
import { voiceClock, voiceTime } from '../../../shared/tools/voice'
import type * as T from '../../../shared/types'
import type { Core } from '../../core'
import { filePiece, filePlaces, findFiles, type Look } from '../../repos/file-find'
import { leftCounts } from '../../repos/file-index'
import { findNear } from '../../repos/file-near'
import { insideReal } from '../open-file'
import { stampOf } from './reconcile'

type Search = SNotionApi['search']

/** 시각이 자리인 것(받아쓴 글, 자막)에 시각의 글을 적는다. 받아쓴 글의 파일은 녹음한 때로 부른다 */
const timed = (p: T.FilePlace): T.FilePlace => (p.place !== 'time' || p.row === null ? p : { ...p, name: voiceClock(p.row * 1000) })
function dressed(hit: T.FileHit): T.FileHit {
  if (!isTranscriptName(hit.fileName)) return { ...hit, at: timed(hit.at) }
  const d = new Date(voiceTime(hit.fileName))
  const when = `${monthDay(localDate(d))} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
  const at = timed(hit.at)
  return { ...hit, say: `${tr('회의 녹음 {when}', { when })} · ${tr('컴퓨터가 받아쓴 글')}`, at: at.name ? { ...at, name: tr('녹음 {time}', { time: at.name }) } : at }
}

export function findApi(core: Core, mode: () => T.FileSearchMode): Pick<Search, 'files' | 'filePlaces' | 'filePiece'> {
  const look: Look = (a) => {
    try {
      const file = core.attachments.resolvePath(a.filePath, a.entryId)
      return file && insideReal(core.paths.attachments, file) ? { url: core.attachments.toUrl(file), ...stampOf(statSync(file)) } : null
    } catch {
      return null
    }
  }
  const off = (): boolean => mode() === 'off' || !!core.paths.missing
  const left = (): T.FileSearch['left'] => {
    const n = leftCounts(core.db, core.paths.searchText)
    return { docs: n.docs, images: mode() === 'all' ? n.images : 0 }
  }
  return {
    files: async (q) => {
      if (off()) return { hits: [], total: 0, left: { docs: 0, images: 0 }, on: false }
      const found = q.near ? findNear(core.db, core.paths.searchText, q, look) : findFiles(core.db, core.paths.searchText, q, look, mode() === 'all')
      return { ...found, hits: found.hits.map(dressed), left: left(), on: true }
    },
    filePlaces: async (attachmentId, text) => (off() ? [] : filePlaces(core.db, core.paths.searchText, attachmentId, text, look).map(timed)),
    filePiece: async (part) => (off() ? null : filePiece(core.db, core.paths.searchText, part, look))
  }
}
