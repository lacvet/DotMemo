/** 받은 항목 하나를 이 컴퓨터의 것과 합친다 */
import { tr } from '../../../shared/i18n'
import { dirname } from 'node:path'
import type { Core } from '../../core'
import { todayId } from '../../repos/entries'
import { isBlankRecurring } from '../../repos/seed-texts'
import { isStable, stableId } from '../data/files'
import type { Along } from './along'
import type { Cuts } from './cuts'
import type { Disk } from './disk'
import type { Wire } from './folder'
import { DELETED, fill, hashOf, holdsMore, type Item, itemOf, type Items, lacksFile, trim } from './items'
import { journalTexts, type Side } from './journal'
import { common, compare, type Fields, join, mergeFields, mergeText, type Version } from './merge'
import { type Past, pastAt } from './past'
import type { Peers } from './peers'
import type { Report } from './report'
import type { Revive } from './revive'
import type { State, SyncStore } from './store'
import { changedAt, type Versions } from './versions'

export interface AcceptPort {
  core: Core
  store: SyncStore
  items: Pick<Items, 'read' | 'write' | 'erase' | 'unhashed'>
  disk: Pick<Disk, 'fileOf' | 'isSwapping' | 'mine'>
  versions: Pick<Versions, 'commitOne' | 'next' | 'keep'>
  report: Pick<Report, 'result' | 'touch' | 'tell'>
  peers: Pick<Peers, 'others' | 'whole'>
  cuts: Pick<Cuts, 'keep'>
  along: Pick<Along, 'erased' | 'also' | 'forget'>
  revive: Pick<Revive, 'isKept' | 'note' | 'unknown' | 'tellAgain'>
  me: string
  now(): string
}
/** 떼었다가 방금 되돌려 요약값을 아직 모르는 첨부. 그대로 버전을 매기면 다른 컴퓨터는 파일이 없는 첨부로 안다 */
export class Unhashed extends Error {}
/**
 * 지운 뒤에 같은 id로 새로 만든 기록(일지, 반복 기록)인지. 그러면 되살아난 것이 아니다.
 * 컴퓨터마다 시계가 다르므로 무엇을 바탕으로 만들었는지부터 본다. 지움을 바탕으로 만들었고, 이 컴퓨터가 그 기록을 보지 못한 채 지웠으면 다시 만든 것이다.
 * 다시 만든 뒤에 또 고친 판만 왔을 때만 만든 때를 견준다
 */
const isRemade = (w: Wire, st: State, device: string): boolean =>
  (!!w.base && !w.base.fields && (st.version[device] ?? 0) <= (w.base.version[device] ?? 0))
  || (isStable(w.id) && compare(st.version, w.version) === 'older' && Date.parse(w.created ?? '') > Date.parse(st.at))

/** 보낸 컴퓨터가 고치기 전의 글. 같으면 적지 않는다. 지웠다는 말에는 글이 아예 없어 undefined다. 빈 글로 보면 예전 글과 새 글이 나란히 합쳐진다 */
const baseText = (w: Wire): string | undefined => w.base?.content ?? w.content

export class Accept {
  constructor(private readonly port: AcceptPort) {}

  /**
   * 받은 항목 하나를 반영한다. 지워야 하는데 아직 지울 차례가 아니면 'erase', 함께 지운 것을 알리는 말이 덜 와서 지워도 되는지 모르면 'later'.
   * 첨부면 Unhashed로 끝날 수 있다
   */
  applyOne(w: Wire, device: string, erasing: boolean): 'erase' | 'later' | undefined {
    const { core, store, items, disk, versions, report, peers, cuts, along, revive, me } = this.port
    const { kind, id } = w
    let st = store.get(kind, id)
    if (st && store.isDirty(kind, id)) {
      if (kind === 'attachment' && items.unhashed(id)) throw new Unhashed()
      versions.commitOne(kind, id)
      st = store.get(kind, id)
    }
    const theirs = itemOf(w)
    const wire = hashOf(theirs)
    const cur = trim(items.read(kind, id), st?.fields)
    /** 받은 내용을 쓴 뒤의 값. 이제 상대가 아는 값은 이 컴퓨터도 안다 */
    const read = (): Item | null => trim(items.read(kind, id), st?.fields, theirs?.fields)
    const hash = hashOf(cur)
    // 첨부는 파일과 함께 먼저 적어 두었다
    const order = st ? compare(st.version, w.version) : cur && kind !== 'attachment' ? 'apart' : 'older'
    if (order === 'newer' || (order === 'same' && st!.wire === wire)) return
    const version = join(st?.version ?? {}, w.version)
    let wrote: Item | null = null
    let gone: string[] = []
    const settle = (next: { hash: string; wire: string; fields: Fields | null; at: string; version?: Version; send?: boolean; base?: State['base'] }): void => {
      store.put(kind, id, {
        version: next.version ?? version, hash: next.hash, wire: next.wire, fields: next.fields, at: next.at,
        shared: !next.base, source: next.send ? me : device, batch: next.send ? 0 : null, base: next.base ?? null
      })
      if (kind === 'entry') {
        if (next.fields) remember(next.version ?? version)
        else store.dropPast(id)
        store.dropBase(id)
      }
      store.clean(kind, id)
      // 비운 채로 올리면 다른 컴퓨터도 비우므로 되돌릴 것이 없다
      if (wrote && gone.length && !next.send) cuts.keep(kind, id, wrote, gone)
    }
    /** 다른 컴퓨터가 밀려난 판을 보고 고쳤을 수 있다. 아직 받지 못한 수정이 오면 합칠 기준이 된다. 지금 판은 기록에 있으니 적지 않는다 */
    const remember = (now: Version): void => {
      // 상대가 하나뿐이고 이제 같은 판을 가졌으면, 앞의 판을 보고 고칠 컴퓨터가 없다
      if (peers.others <= 1 && Object.keys(now).length <= 2 && compare(now, w.version) === 'same') {
        store.dropPast(id)
        return
      }
      if (st?.base?.fields) versions.keep(id, st.base.version, '', { fields: st.base.fields, content: store.baseContent(id) ?? cur?.content })
      if (w.base?.fields && baseText(w) !== undefined) versions.keep(id, w.base.version, '', { fields: w.base.fields, content: baseText(w) })
      if (st && compare(now, st.version) !== 'same') versions.keep(id, st.version, st.at, cur)
      if (compare(now, w.version) !== 'same') versions.keep(id, w.version, w.at, theirs)
    }
    const write = (i: Item): Item => {
      // 받은 본문으로 바꾸기 전에 지금 본문을 버전 기록에 남긴다
      if (kind === 'entry' && cur && cur.content !== i.content) core.snapshots.keepRecent(id, cur.content!, Date.parse(this.port.now()))
      if (kind === 'attachment') return read() ?? i
      gone = items.write(kind, id, i)
      wrote = i
      report.touch(kind, id)
      report.result.received++
      if (kind === 'entry') report.result.entries++
      return read() ?? i
    }

    // 상대에게는 이 첨부의 파일이 없다. 파일을 가진 이 컴퓨터가 다시 올린다
    if (kind === 'attachment' && theirs && cur && lacksFile(cur.fields, theirs.fields)) {
      settle({
        hash, wire: hash, fields: cur.fields, at: w.at, version: versions.next(version), send: true, base: { version: w.version, fields: theirs.fields }
      })
      return
    }
    if (hash === wire) {
      // 내용이 같으면 버전만 합친다. 이 컴퓨터가 올린 묶음은 그대로 유효하다
      const last = st && st.at > w.at ? st.at : w.at
      settle({ hash, wire, fields: read()?.fields ?? null, at: st && !theirs ? along.also(w, st, me, peers.whole.has(device)) : last })
      if (st && st.batch !== null) core.db.run('UPDATE sync_state SET source = ?, batch = ? WHERE kind = ? AND id = ?', [st.source, st.batch, kind, id])
      return
    }
    if (!theirs) {
      // 다른 컴퓨터에서 지웠다. 그동안 이 컴퓨터에서 고쳤거나 그 컴퓨터가 모르는 첨부가 있으면 남긴다
      const added = kind === 'entry' && order !== 'apart' ? revive.unknown(id, device) : []
      if (added.length && !peers.whole.has(device)) return 'later'
      if (order === 'apart' || added.length) {
        // 지운 컴퓨터가 지울 때 보던 글. 그 컴퓨터가 같은 id로 다시 만들었으면 이것을 기준으로 합친다. 없으면 새 글과 남긴 글 가운데 하나만 남는다
        const seen = kind !== 'entry' ? null : order === 'apart' ? this.baseOf(w, st, cur!) : { fields: cur!.fields, content: cur!.content ?? '' }
        // 다시 이은 컴퓨터는 아는 버전이 없어 지웠다는 말과 버전이 같아진다. 그대로 알리면 다른 컴퓨터는 둘 가운데 먼저 읽은 것만 본다
        settle({
          hash, wire: hash, fields: cur!.fields, at: st?.at ?? w.at, version: st && !added.length ? version : versions.next(version), send: true,
          ...(seen?.fields && { base: { version: w.version, fields: seen.fields } })
        })
        if (seen?.fields) store.setBase(id, seen.content)
        if (kind === 'entry') along.erased(id, w.at)
        revive.tellAgain(added)
        return
      }
      // 남긴 기록과 함께 지운 첨부나 알림이다. 지웠다는 말보다 새 버전으로 알려야 지운 컴퓨터도 돌려받는다
      if (revive.isKept(w)) {
        if (kind === 'attachment' && items.unhashed(id)) throw new Unhashed()
        settle({ hash, wire: hash, fields: cur!.fields, at: st?.at ?? w.at, version: versions.next(version), send: true })
        return
      }
      if (!erasing) return 'erase'
      const file = kind === 'attachment' ? disk.fileOf(id) : null
      if (file) disk.isSwapping(dirname(file))
      items.erase(kind, id)
      if (kind === 'attachment') store.setFileMark(id, null)
      if (file) disk.mine(dirname(file))
      report.touch(kind, id)
      report.result.received++
      settle({ hash: hashOf(read()), wire, fields: read()?.fields ?? null, at: w.at })
      return
    }
    if (order === 'older' || !cur) {
      if (kind === 'entry' && st?.hash === DELETED) {
        if (isRemade(w, st, device)) along.forget(id)
        else revive.note(id)
      }
      const now = write(theirs)
      const got = { hash: hashOf(now), wire, fields: now.fields, at: w.at }
      // 상대가 모르는 값을 이 컴퓨터가 지켰다. 받은 내용을 기준으로 다시 올려야 상대와 새로 이은 컴퓨터도 받는다
      if (holdsMore(now.fields, theirs.fields)) {
        settle({ ...got, wire: got.hash, version: versions.next(version), send: true, base: { version, fields: theirs.fields } })
      } else {
        // 지운 것이 되살아나면 지운 것까지 센 버전이 되어, 다른 컴퓨터가 그사이 합친 글보다 새 것이 된다. 알리지 않으면 이 컴퓨터만 글이 다르다
        // 이 컴퓨터에서 지운 것을 가리켜 비운 값이 있으면 알리지 않는다. 알리면 다른 컴퓨터에서도 연결이 끊긴다
        settle({ ...got, send: !!st && order === 'apart' && kind === 'entry' && !gone.length })
      }
      return
    }

    // ── 양쪽에서 고쳤다 ──
    const mine = { at: st?.at ?? changedAt(cur, ''), hash, item: { ...cur, fields: fill(cur.fields, theirs.fields) } }
    const other = { at: w.at, hash: wire, item: { ...theirs, fields: fill(theirs.fields, cur.fields) } }
    const [early, late] = mine.at < other.at || (mine.at === other.at && mine.hash < other.hash) ? [mine, other] : [other, mine]
    const base = this.baseOf(w, st, cur)
    const merged: Item = {
      ...late.item, fields: mergeFields(base?.fields ?? null, early.item.fields, late.item.fields),
      updated: [cur.updated, theirs.updated].filter(Boolean).sort().at(-1)
    }
    if (kind === 'entry' && cur.content !== theirs.content) {
      const side = (x: typeof early): Side => ({ title: x.item.fields['title'], text: x.item.content! })
      const [from, a, b] = base?.day ? journalTexts(base.day, side(early), side(late)) : [base?.content, early.item.content!, late.item.content!]
      const text = from === undefined ? null : mergeText(from, a, b)
      merged.content = text ?? late.item.content!
      if (text === null) {
        if (base) this.copyLoser(id, early.item)
        else {
          core.db.run('INSERT OR IGNORE INTO snapshots (id,entry_id,content,created_at) VALUES (?,?,?,?)', [
            stableId('sync', id, early.item.content!), id, early.item.content!, this.port.now()
          ])
          // 밀려난 것이 아무도 고치지 않은 빈 반복 기록이면 알릴 일이 아니다
          if (!isBlankRecurring(early.item.fields['title'], early.item.fields['date'], early.item.content!)) {
            report.result.kept.push({ id, title: String(merged.fields['title'] ?? '') || tr('제목 없음') })
          }
        }
      }
    }
    const goal = hashOf(merged)
    const now = goal === hash ? cur : write(merged)
    // 버전을 매기지 않았던 내용이 남았으면 이 컴퓨터의 수정으로 센다
    const counted = st ? version : goal === wire ? w.version : join({ [me]: 1 }, w.version)
    const send = goal !== wire
    // 상대는 이 결과를 받기 전에도 더 고칠 수 있다. 그때 합칠 기준은 상대가 올렸던 내용이다
    settle({
      hash: hashOf(now), wire: goal, fields: now.fields, at: late.at, version: counted, send,
      ...(send && { base: { version: w.version, fields: theirs.fields } })
    })
    if (send && kind === 'entry') store.setBase(id, theirs.content ?? '')
    return
  }
  private baseOf(w: Wire, st: State | null, cur: Item): { fields: Fields | null; content: string; /** 두 컴퓨터가 각자 만든 일지의 날짜 */ day?: string } | null {
    const point = common(st?.version ?? {}, w.version)
    if (Object.keys(point).length) {
      // 지운 뒤 다시 만든 기록은 기준이 '지움'이라 글이 없다. 그것을 기준으로 삼으면 새로 쓴 글이 고치지 않은 글이 되어 예전 글에 진다
      const text = w.kind === 'entry' ? baseText(w) : ''
      if (w.base?.fields && text !== undefined && compare(w.base.version, point) === 'same') return { fields: w.base.fields, content: text }
      if (st?.base?.fields && compare(st.base.version, point) === 'same') {
        return { fields: st.base.fields, content: this.port.store.baseContent(w.id) ?? cur.content ?? '' }
      }
      const past = st && w.kind === 'entry' && compare(st.version, w.version) === 'apart' ? pastAt(this.known(w, st, cur), point) : null
      if (past) return past
    }
    // 두 컴퓨터가 같은 날의 기록을 각자 만들었다
    const date = cur.fields['date']
    if (w.kind === 'entry' && typeof date === 'string' && w.id === todayId(date)) return { fields: null, content: '', day: date }
    return null
  }
  /** 기억한 지난 판과 지금 두 쪽이 가진 판 */
  private known(w: Wire, st: State, cur: Item): Past[] {
    const { store } = this.port
    const out = store.past(w.id)
    const add = (version: Version, at: string, fields: Fields | null, content: string | undefined): void => {
      if (fields && !out.some((p) => compare(p.version, version) === 'same')) out.push({ version, at, fields, content: content ?? '' })
    }
    add(st.version, st.at, cur.fields, cur.content)
    add(w.version, w.at, w.fields, w.content)
    if (st.base) add(st.base.version, '', st.base.fields, store.baseContent(w.id) ?? cur.content)
    if (w.base && baseText(w) !== undefined) add(w.base.version, '', w.base.fields, baseText(w))
    return out
  }
  /** 같은 곳을 다르게 고쳤다. 먼저 고친 쪽을 별도 기록으로 남긴다. 두 컴퓨터가 같은 id로 만들어 한 개가 된다 */
  private copyLoser(id: string, i: Item): void {
    const { core, store, items, report } = this.port
    const copy = stableId('sync-conflict', id, i.content!)
    if (core.db.get('SELECT 1 AS x FROM entries WHERE id = ?', [copy]) || store.get('entry', copy)) return
    // 두 컴퓨터가 같은 사본을 만들도록 화면의 언어와 관계없이 한국어로 저장한다. 보일 때는 showTitle이 옮긴다
    const title = `${String(i.fields['title'] ?? '') || '제목 없음'} (충돌 사본)`
    items.write('entry', copy, { ...i, fields: { ...i.fields, title } })
    store.mark('entry', copy)
    report.touch('entry', copy)
    report.tell(copy, title)
  }
}
