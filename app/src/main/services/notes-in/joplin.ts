/** Joplin의 JEX. tar 안에 글, 수첩, 태그, 첨부가 저마다 파일 하나로 들어 있다 */
import { posix } from 'node:path'
import { applyEdits, UNLINKABLE } from '../../repos/links'
import { replaceDests, scanLinks } from '../export/links'
import { isoTime } from '../import-files'
import { readHtml } from './markdown'
import { Used } from './links'
import { dayOf, type Note, type Open } from './reader'
import { readText, type TreeFile } from './tree'

interface Item { title: string; body: string; props: Map<string, string> }
const TYPE = { note: '1', folder: '2', resource: '4', tag: '5', link: '6' }
/** 제목, 빈 줄, 본문, 빈 줄, '이름: 값' 줄들. 아래에서부터 빈 줄까지가 값이다 */
export function readItem(text: string): Item {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const props = new Map<string, string>()
  while (lines.length && !lines.at(-1)!.trim()) lines.pop()
  while (lines.length) {
    const l = lines.pop()!
    if (!l.trim()) break
    const at = l.indexOf(':')
    if (at > 0) props.set(l.slice(0, at).trim(), l.slice(at + 1).trim())
  }
  return { title: (lines[0] ?? '').trim(), body: lines.slice(2).join('\n'), props }
}
/** 0이거나 비었으면 없는 것이다. 시각은 숫자(ms)로도, 글로도 적힌다 */
const when = (v: string | undefined): string | null => (!v || v === '0' ? null : isoTime(/^\d+$/.test(v) ? new Date(Number(v)).toISOString() : v))

export const openJex: Open = (tree, shelf) => {
  const files = new Map(tree.files.filter((f) => /^resources\//.test(f.path)).map((f) => [posix.basename(f.path).slice(0, 32).toLowerCase(), f]))
  const used = new Set<TreeFile>()
  let ready: Promise<{ notes: { f: TreeFile; title: string }[]; titles: Map<string, string>; folders: Map<string, { title: string; parent: string }>; tags: Map<string, string[]>; names: Map<string, string> }> | null = null
  const load = () => (ready ??= (async () => {
    const out = { notes: [] as { f: TreeFile; title: string }[], titles: new Map<string, string>(), folders: new Map<string, { title: string; parent: string }>(), tags: new Map<string, string[]>(), names: new Map<string, string>() }
    const tagNames = new Map<string, string>()
    const pairs: [string, string][] = []
    for (const f of tree.files) {
      if (f.path.includes('/') || !/\.md$/i.test(f.path)) continue
      const { title, props } = readItem((await readText(f)).toString('utf8'))
      const id = (props.get('id') ?? '').toLowerCase()
      const type = props.get('type_')
      if (type === TYPE.note) { out.notes.push({ f, title }); out.titles.set(id, title) }
      else if (type === TYPE.folder) out.folders.set(id, { title, parent: (props.get('parent_id') ?? '').toLowerCase() })
      else if (type === TYPE.tag) tagNames.set(id, title)
      else if (type === TYPE.resource) out.names.set(id, title)
      else if (type === TYPE.link) pairs.push([(props.get('note_id') ?? '').toLowerCase(), (props.get('tag_id') ?? '').toLowerCase()])
    }
    for (const [note, tag] of pairs) if (tagNames.has(tag)) out.tags.set(note, [...(out.tags.get(note) ?? []), tagNames.get(tag)!])
    return out
  })())
  /** 맨 위 수첩의 이름 */
  const top = (id: string, folders: Map<string, { title: string; parent: string }>): string | undefined => {
    let at = folders.get(id)
    for (let i = 0; at && folders.has(at.parent) && i < 20; i++) at = folders.get(at.parent)
    return at?.title || undefined
  }
  return {
    app: 'joplin',
    count: async () => (await load()).notes.length,
    folders: async () => { const { folders } = await load(); return [...new Set([...folders.keys()].map((id) => top(id, folders)).filter((x): x is string => !!x))] },
    left: () => [...files.values()].filter((f) => !used.has(f)).length,
    async *notes() {
      const { notes, titles, folders, tags, names } = await load()
      for (const { f, title } of notes) {
        const { body: text, props } = readItem((await readText(f)).toString('utf8'))
        const id = (props.get('id') ?? '').toLowerCase()
        const mine = new Used()
        const byRef = new Map<string, TreeFile>()
        let body = props.get('markup_language') === '2' ? readHtml(text).body : text
        const refOf = (dest: string): string | null => /^:\/([0-9a-f]{32})/i.exec(dest)?.[1]?.toLowerCase() ?? null
        body = applyEdits(body, scanLinks(body).filter((l) => !l.image && titles.has(refOf(l.dest) ?? '')).map((l) => {
          const to = titles.get(refOf(l.dest)!)!
          return { from: l.start, to: l.end, text: UNLINKABLE.test(to) ? l.label : `[[${to}${l.label.trim() && l.label.trim() !== to && !/[|\]]/.test(l.label) ? `|${l.label.trim()}` : ''}]]` }
        }))
        body = replaceDests(body, new Set(), (l) => {
          const ref = refOf(l.dest)
          const file = ref && files.get(ref)
          if (!file) return null
          used.add(file)
          // 첨부의 이름은 따로 적혀 있다. 파일의 이름은 번호뿐이다
          let put = byRef.get(ref)
          if (!put) {
            const given = names.get(ref) || posix.basename(file.path)
            const path = /\.[^.]+$/.test(given) ? given : given + posix.extname(file.path)
            byRef.set(ref, (put = { ...file, path, real: async () => shelf.put(path, await file.read()) }))
          }
          return mine.add(put) + l.dest.slice(34)
        })
        const due = dayOf(when(props.get('todo_due')))
        if (props.get('is_todo') === '1') body = `- [${when(props.get('todo_completed')) ? 'x' : ' '}] ${title}${due ? ` >${due}` : ''}\n${body ? `\n${body}` : ''}`
        const created = when(props.get('user_created_time')) ?? when(props.get('created_time'))
        const url = props.get('source_url')
        yield {
          from: title || posix.basename(f.path), title, body: url ? `${body}\n\n<${url}>` : body, find: mine.find, tags: tags.get(id), entryDate: dayOf(created) ?? undefined,
          created, updated: when(props.get('user_updated_time')) ?? when(props.get('updated_time')), project: top((props.get('parent_id') ?? '').toLowerCase(), folders)
        } satisfies Note
      }
    }
  }
}
