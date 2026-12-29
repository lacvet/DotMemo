/** Obsidian 보관함, Joplin의 Markdown, 그 밖의 Markdown 폴더 */
import { posix } from 'node:path'
import type { NoteApp } from '../../../shared/notes-in'
import { decodeText, isDate, isoTime, readYaml, tagsOf } from '../import-files'
import { htmlToMarkdown, plainText } from './html'
import { dueDates, inlineTags } from './links'
import { dayOf, fileSource, type Open, type Parsed, topFolder } from './reader'
import { readText, type TreeFile } from './tree'

/** 본문으로 옮겼거나 이 앱에 자리가 있는 이름. 이것만 있으면 맨 위의 묶음을 본문에 남기지 않는다 */
const MOVED = new Set(['title', 'date', 'created', 'updated', 'modified', 'wordcount', 'project', 'tags', 'tag', 'pinned', 'favorite', 'completed?', 'due'])
const one = (v: string | string[] | undefined): string | undefined => (typeof v === 'string' && v ? v : undefined)
export const stem = (f: { path: string }): string => posix.basename(f.path).replace(/\.[^.]+$/, '')
/** 본문의 첫 제목이 기록의 제목과 같으면 뗀다 */
export function dropHeading(body: string, title: string | null): { title: string | null; body: string } {
  const h1 = /^\s*#[ \t]+(.+?)[ \t]*#*[ \t]*(?:\r?\n|$)(?:[ \t]*\r?\n)?/.exec(body)
  return h1 && (title === null || h1[1]!.trim() === title.trim()) ? { title: h1[1]!.trim(), body: body.slice(h1[0].length) } : { title, body }
}
/** HTML로 저장된 글. 파일의 주소는 그대로 두고 나중에 함께 바꾼다 */
export function readHtml(html: string): { title: string | null; body: string } {
  const title = plainText(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').trim() || null
  const local = (src: string): boolean => !!src && !/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(src)
  return dropHeading(htmlToMarkdown(html, {
    file: (src, tag) => (local(src) ? { url: src.replace(/ /g, '%20').replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29')), name: posix.basename(src), image: tag === 'img' }
      : tag === 'img' && /^https?:/i.test(src) ? { url: src, name: '', image: true } : null)
  }), title)
}

async function parse(f: TreeFile, app: NoteApp): Promise<Parsed> {
  const text = decodeText(await readText(f))
  if (/\.html?$/i.test(f.path)) {
    const h = readHtml(text)
    return { title: h.title ?? stem(f), body: h.body, date: isDate(stem(f)) }
  }
  const yaml = readYaml(text, /^([^\s:#-][^:]*?):(?:\s+(.*))?$/u)
  const raw = yaml?.raw ?? {}
  const own = one(raw['title']) ?? null
  // 읽지 못한 값이 있으면 머리글을 본문에 남긴다
  const when = isoTime(one(raw['due']))
  const unread = ['date', 'created', 'updated', 'modified'].some((k) => one(raw[k]) && !isoTime(one(raw[k])) && !isDate(one(raw[k]))) || (!!one(raw['due']) && !(when && one(raw['completed?'])))
  const kept = !yaml || (!unread && Object.keys(raw).every((k) => MOVED.has(k))) ? text.slice(yaml?.length ?? 0).replace(/^(?:[ \t]*\r?\n)+/, '') : text
  // Obsidian은 파일의 이름이 제목이다. 다른 앱은 첫 제목을 먼저 본다
  const cut = kept === text && yaml ? { title: own, body: text } : dropHeading(kept, own ?? (app === 'obsidian' ? stem(f) : null))
  const title = cut.title?.trim() || stem(f)
  let body = dueDates(cut.body)
  if (one(raw['completed?'])) {
    const due = dayOf(when)
    body = `- [${raw['completed?'] === 'yes' ? 'x' : ' '}] ${title}${due ? ` >${due}` : ''}\n${body ? `\n${body}` : ''}`
  }
  const tags = [...new Set([...tagsOf(raw), ...(app === 'joplin' ? [] : inlineTags(cut.body))])]
  return {
    title, body, tags, date: isDate(one(raw['date'])) ?? dayOf(isoTime(one(raw['date']))) ?? isDate(stem(f)), project: one(raw['project']), created: isoTime(one(raw['created'])), updated: isoTime(one(raw['updated']) ?? one(raw['modified'])),
    isPinned: raw['pinned'] === 'true', isFavorite: raw['favorite'] === 'true'
  }
}
export const openMarkdown = (app: NoteApp): Open => (tree) => fileSource(tree, {
  app, folder: topFolder, parse: (f) => parse(f, app),
  isNote: (f) => /\.(?:md|markdown)$/i.test(f.path) || (app !== 'obsidian' && /\.html?$/i.test(f.path))
})
