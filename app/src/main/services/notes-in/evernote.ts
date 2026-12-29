/** Evernote의 ENEX. 수백 MB일 수 있어 글 하나씩 흘려 읽는다 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { basename } from 'node:path'
import { tr } from '../../../shared/i18n'
import { walkXml } from '../file-search/read/xml'
import { isoTime } from '../import-files'
import { htmlToMarkdown } from './html'
import { Used } from './links'
import { dayOf, type Note, type Source } from './reader'
import { Shelf, type TreeFile } from './tree'

/** '20260412T013000Z' */
const stamp = (s: string): string | null => { const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(s.trim()); return m ? isoTime(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) : null }
interface Resource { data: string[]; mime: string; name: string }
interface Raw { title: string; content: string[]; created: string; updated: string; tags: string[]; url: string; files: Resource[]; tasks: { title: string; status: string; due: string }[] }
const empty = (): Raw => ({ title: '', content: [], created: '', updated: '', tags: [], url: '', files: [], tasks: [] })
const EXT: Record<string, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp', 'image/svg+xml': '.svg', 'application/pdf': '.pdf', 'audio/wav': '.wav', 'audio/mpeg': '.mp3', 'audio/amr': '.amr', 'audio/x-m4a': '.m4a' }

/** 글 하나를 다 읽을 때마다 on을 부르고, 끝날 때까지 다음 조각을 읽지 않는다 */
async function eachNote(path: string, on: (n: Raw) => Promise<void>, stopped: () => boolean): Promise<void> {
  const trail: string[] = []
  let note: Raw | null = null
  let file: Resource | null = null
  const ready: Raw[] = []
  let broken = false
  const add = (t: string): void => {
    if (!note) return
    const at = trail.at(-1)
    const up = trail.at(-2)
    if (up === 'note') {
      if (at === 'title') note.title += t
      else if (at === 'content') note.content.push(t)
      else if (at === 'created') note.created += t
      else if (at === 'updated') note.updated += t
      else if (at === 'tag') note.tags[note.tags.length - 1] += t
    } else if (at === 'source-url' && up === 'note-attributes') note.url += t
    else if (file && at === 'data') file.data.push(t.replace(/\s+/g, ''))
    else if (file && at === 'mime') file.mime += t.trim()
    else if (file && at === 'file-name') file.name += t
    else if (up === 'task') {
      const task = note.tasks.at(-1)!
      if (at === 'title') task.title += t
      else if (at === 'taskStatus') task.status += t.trim()
      else if (at === 'dueDate') task.due += t.trim()
    }
  }
  async function* source(): AsyncGenerator<Buffer> {
    for await (const c of createReadStream(path, { highWaterMark: 1 << 18 })) {
      yield c as Buffer
      for (const n of ready.splice(0)) if (!stopped()) await on(n)
    }
  }
  await walkXml(source(), {
    open: (name) => {
      if (name === 'note') note = empty()
      else if (name === 'tag') note?.tags.push('')
      else if (name === 'resource') file = { data: [], mime: '', name: '' }
      else if (name === 'task') note?.tasks.push({ title: '', status: '', due: '' })
      trail.push(name)
    },
    text: add,
    close: (name, cut) => {
      trail.pop()
      // 끝까지 오지 않은 글은 첨부가 잘렸을 수 있어 넣지 않는다
      if (cut) { broken = true; return }
      if (name === 'resource' && file) { note?.files.push(file); file = null }
      else if (name === 'note' && note) { ready.push(note); note = null }
    }
  }, stopped, true)
  for (const n of ready.splice(0)) if (!stopped()) await on(n)
  if (broken && !stopped()) throw new Error(tr('파일이 손상되었습니다. 끝까지 복사되지 않았거나 다른 파일입니다.'))
}

async function toNote(n: Raw, project: string, shelf: Shelf): Promise<Note> {
  const used = new Used()
  const byHash = new Map<string, { url: string; name: string; image: boolean; seen: boolean }>()
  for (const [i, r] of n.files.entries()) {
    const data = Buffer.from(r.data.join(''), 'base64')
    const name = r.name.trim() || `${n.title.trim().slice(0, 40) || 'file'}-${i + 1}${EXT[r.mime] ?? ''}`
    const at = await shelf.put(name, data)
    const hash = createHash('md5').update(data).digest('hex')
    const f: TreeFile = { path: name, key: hash, size: data.length, at: null, read: async () => data, real: async () => at }
    // 본문은 내용의 MD5로 첨부를 가리킨다
    byHash.set(hash, { url: used.add(f), name, image: r.mime.startsWith('image/'), seen: false })
  }
  const content = n.content.join('')
  let body = htmlToMarkdown(content.replace(/<en-crypt[\s\S]*?<\/en-crypt>/gi, () => `<p>${tr('[암호로 잠긴 글이라 가져오지 못했습니다]')}</p>`), {
    file: (src, tag) => {
      const hit = tag === 'en-media' ? byHash.get(src.toLowerCase()) : undefined
      if (hit) hit.seen = true
      return hit ?? (tag === 'img' && /^https?:/i.test(src) ? { url: src, name: '', image: true } : null)
    }
  })
  const tasks = n.tasks.filter((t) => t.title.trim()).map((t) => {
    const due = dayOf(stamp(t.due))
    return `- [${t.status === 'completed' ? 'x' : ' '}] ${t.title.replace(/\s+/g, ' ').trim()}${due ? ` >${due}` : ''}`
  })
  // 본문이 가리키지 않는 첨부도 버리지 않는다
  const rest = [...byHash.values()].filter((x) => !x.seen).map((x) => (x.image ? `![${x.name.replace(/[[\]]/g, ' ')}](${x.url})` : `[${x.name.replace(/[[\]]/g, ' ')}](${x.url})`))
  body = [body, tasks.join('\n'), rest.join('\n\n'), n.url.trim() && `<${n.url.trim()}>`].filter(Boolean).join('\n\n')
  const created = stamp(n.created)
  return {
    from: n.title.trim() || project, title: n.title.trim(), body, find: used.find, files: used.key, tags: n.tags.map((t) => t.trim()).filter(Boolean),
    entryDate: dayOf(created) ?? undefined, created, updated: stamp(n.updated), project
  }
}

export function openEnex(paths: readonly string[], stopped: () => boolean): Source {
  const name = (p: string): string => basename(p).normalize('NFC').replace(/\.enex$/i, '')
  return {
    app: 'evernote', folders: async () => paths.map(name), left: () => 0,
    async count() {
      let n = 0
      for (const p of paths) {
        let tail = ''
        for await (const c of createReadStream(p, 'latin1')) {
          const t = tail + (c as string)
          n += t.split('<note>').length - 1
          tail = t.slice(-5)
        }
      }
      return n
    },
    async *notes() {
      for (const p of paths) {
        const shelf = new Shelf()
        // 읽는 쪽이 밀어 주는 것을 받는 쪽이 하나씩 꺼내 간다
        const box: Note[] = []
        let wake = (): void => {}
        let taken = (): void => {}
        let done = false
        let quit = false
        let failed: unknown
        const reading = eachNote(p, async (n) => {
          box.push(await toNote(n, name(p), shelf))
          if (quit) return
          const next = new Promise<void>((r) => { taken = r })
          wake()
          await next
          await shelf.clear()
        }, () => quit || stopped()).catch((e: unknown) => { failed = e }).finally(() => { done = true; wake() })
        try {
          for (;;) {
            if (!box.length && !done) await new Promise<void>((r) => { wake = r })
            const next = box.shift()
            if (next) { yield next; taken() }
            else if (done) break
          }
          if (failed) yield { from: basename(p), failed }
        } finally {
          quit = true
          taken()
          await reading
          await shelf.clear()
        }
      }
    }
  }
}
