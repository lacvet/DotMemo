/** 내보내기 전에 기록에서 개인정보로 보이는 번호를 찾고, 고른 종류를 가려서 내보내게 한다. 원본 기록은 읽기만 한다 */
import { blockRefs, blockText, inspect, maskPrivate, type PrivacyReport, type PrivacyText } from '../../shared/privacy'
import { PRIVACY_KINDS, type PrivacyKind } from '../../shared/privacy-kinds'
import type { Core } from '../core'
import type { Sqlite } from '../db/sqlite'
import { resolveBlock } from '../repos/blocks'

/** 기록 1만 건이면 0.1초가 넘어 작업자에서 돌린다(jobs.ts) */
export function inspectNotes(db: Sqlite, ids: readonly string[]): PrivacyReport {
  function* texts(): Generator<PrivacyText> {
    for (const id of new Set(ids)) {
      const e = db.get<{ title: string; content: string }>('SELECT title, content FROM entries WHERE id = ?', [id])
      if (!e) continue
      // 끼워 넣은 블록은 다른 기록의 글로 나간다
      const blocks = blockRefs(e.content).map((ref) => resolveBlock(db, ref)).filter((b) => b !== null)
      yield { title: e.title, parts: [e.title, e.content, ...blocks.map((b) => blockText(b.content, b.entryTitle))] }
    }
  }
  return inspect(texts())
}

/**
 * 읽은 글에서 고른 종류를 가려 주는 Core. 내보내기는 이것을 그대로 쓰므로 형식마다 따로 가리지 않는다.
 * 제목, 본문, 다른 기록에서 끼워 넣은 블록을 가린다. DB에는 닿지 않는다.
 */
export function maskedCore(core: Core, kinds: readonly PrivacyKind[] | undefined): Core {
  const on = new Set(PRIVACY_KINDS.map((k) => k.id).filter((k) => kinds?.includes(k)))
  if (!on.size) return core
  const hide = (t: string): string => maskPrivate(t, on)
  const entries: Core['entries'] = Object.create(core.entries, {
    require: { value: (id: string) => { const e = core.entries.require(id); return { ...e, title: hide(e.title), content: hide(e.content) } } }
  })
  const blocks: Core['blocks'] = Object.create(core.blocks, {
    resolve: { value: (id: string) => { const b = core.blocks.resolve(id); return b && { ...b, content: hide(b.content), entryTitle: hide(b.entryTitle) } } }
  })
  return Object.create(core, { entries: { value: entries }, blocks: { value: blocks } })
}
