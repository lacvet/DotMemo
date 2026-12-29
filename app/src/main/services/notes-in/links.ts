/** 다른 앱의 링크와 첨부 주소를 이 앱의 것으로 바꾼다. 글 안에서 바꿀 자리만 고치고 나머지는 그대로 둔다 */
import { posix } from 'node:path'
import { applyEdits, type Edit, UNLINKABLE } from '../../repos/links'
import { codeFree, isFileRef, readImage, scanLinks, scanWiki } from '../export/links'
import type { TreeFile } from './tree'

export const NOTE = /\.(?:md|markdown|html?|csv)$/i
const IMAGE = /\.(?:png|jpe?g|gif|webp|svg|bmp|avif|heic|tiff?)$/i
const bare = (p: string): string => p.replace(NOTE, '')
const key = (p: string): string => p.normalize('NFC').toLowerCase()
const decoded = (s: string): string => { try { return decodeURIComponent(s) } catch { return s } }

/** 어느 글이 무엇을 가리키는지 찾는다. 글은 제목으로, 파일은 자리나 이름으로 */
export class Places {
  private notes = new Map<string, string>()
  private noteNames = new Map<string, string>()
  private files = new Map<string, TreeFile>()
  private fileNames = new Map<string, TreeFile>()
  readonly used = new Set<TreeFile>()

  constructor(files: readonly TreeFile[]) {
    for (const f of files) {
      this.files.set(key(f.path), f)
      const name = key(posix.basename(f.path))
      if (!this.fileNames.has(name)) this.fileNames.set(name, f)
    }
  }
  /** title: 이 앱에서 쓸 제목 */
  name(path: string, title: string): void {
    this.notes.set(key(bare(path)), title)
    const name = key(bare(posix.basename(path)))
    if (!this.noteNames.has(name)) this.noteNames.set(name, title)
  }
  private spots(from: string, target: string): string[] {
    const t = target.replace(/\\/g, '/').replace(/^\.\//, '')
    return [...new Set([t, decoded(t)])].flatMap((x) => [posix.join(posix.dirname(from), x), posix.normalize(x.replace(/^\/+/, ''))]).map(key)
  }
  titleOf(from: string, target: string): string | null {
    for (const s of this.spots(from, target)) {
      const hit = this.notes.get(bare(s))
      if (hit !== undefined) return hit
    }
    return this.noteNames.get(key(bare(posix.basename(decoded(target))))) ?? null
  }
  fileOf(from: string, target: string): TreeFile | null {
    for (const s of this.spots(from, target)) {
      const hit = this.files.get(s)
      if (hit) return hit
    }
    return this.fileNames.get(key(posix.basename(decoded(target)))) ?? null
  }
}

/** 글 하나가 쓰는 파일. 본문에는 자리표를 적고, 저장할 때 첨부의 주소로 바뀐다 */
export class Used {
  private by = new Map<string, TreeFile>()
  constructor(private places?: Places) {}
  add(f: TreeFile): string {
    this.places?.used.add(f)
    for (const [k, v] of this.by) if (v === f) return k
    const url = `in/${this.by.size}/${encodeURIComponent(posix.basename(f.path)).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))}`
    this.by.set(url, f)
    return url
  }
  /** 같은 이름의 다른 파일을 가려낸다 */
  get key(): string { return [...this.by.values()].map((f) => `\n${f.key ?? f.path}`).join('') }
  readonly find = async (dest: string): Promise<string | null> => (await this.by.get(dest)?.real()) ?? null
}

/** 표의 줄에서는 보일 글을 적지 않는다. '|'가 칸을 나눈다 */
const wiki = (md: string, at: number, title: string, tail: string, shown: string): string => {
  if (UNLINKABLE.test(title) || /\]\]/.test(shown)) return shown || title
  const cell = /^[ \t>]*\|/.test(md.slice(md.lastIndexOf('\n', at - 1) + 1, at + 1))
  return `[[${title}${tail}${shown && shown !== title && !cell ? `|${shown}` : ''}]]`
}

export function moveLinks(md: string, from: string, places: Places, used: Used): string {
  const edits: Edit[] = []
  for (const w of scanWiki(md)) {
    const [target = '', ...rest] = w.inner.split('|')
    const cut = target.indexOf('#')
    const path = (cut < 0 ? target : target.slice(0, cut)).trim()
    if (!path) continue // 같은 글 안의 제목
    const embed = md[w.start - 1] === '!'
    const at = embed ? w.start - 1 : w.start
    const file = /\.[A-Za-z0-9]{1,8}$/.test(path) && !NOTE.test(path) ? places.fileOf(from, path) : null
    if (file) {
      const name = posix.basename(file.path).replace(/[[\]|]/g, ' ')
      const size = rest.find((x) => /^\d+(?:x\d+)?$/.test(x.trim()))?.trim()
      edits.push({ from: at, to: w.end, text: embed && IMAGE.test(file.path) ? `![${name}${size ? `|${size}` : ''}](${used.add(file)})` : `[${rest.join('|').trim() || name}](${used.add(file)})` })
      continue
    }
    const title = places.titleOf(from, path)
    if (title === null || (title === target.trim() && !embed)) continue
    edits.push({ from: at, to: w.end, text: wiki(md, at, title, cut < 0 ? '' : target.slice(cut).trimEnd(), rest.join('|').trim() || (path === title ? '' : posix.basename(path))) })
  }
  for (const l of scanLinks(md)) {
    if (!isFileRef(l.dest)) continue
    const { dest } = readImage('', l.dest)
    const path = dest.replace(/[?#].*$/, '')
    if (!path) continue
    const title = l.image || !NOTE.test(path) ? null : places.titleOf(from, path)
    if (title !== null) edits.push({ from: l.start, to: l.end, text: wiki(md, l.start, title, '', l.label.trim()) })
    else {
      const file = places.fileOf(from, path)
      if (file) edits.push({ from: l.destStart, to: l.destEnd, text: used.add(file) + l.dest.slice(dest.length) })
    }
  }
  edits.sort((a, b) => a.from - b.from)
  return applyEdits(md, edits.filter((e, i) => i === 0 || e.from >= edits[i - 1]!.to))
}

/** 본문에 적은 #태그. 숫자만 있는 것은 태그가 아니다 */
export function inlineTags(md: string): string[] {
  const out = new Set<string>()
  for (const { line, skip } of codeFree(md))
    for (const m of line.matchAll(/(?<=^|[\s(])#(?:\[\[([^\]]+)\]\]|([\p{L}\p{N}_/-]*[\p{L}_][\p{L}\p{N}_/-]*))/gu)) if (!skip(m.index)) out.add((m[1] ?? m[2]!).replace(/^\/+|\/+$/g, ''))
  return [...out].filter(Boolean).slice(0, 30)
}

const DAY = /\s*(?:📅|📆|🗓️?|\[(?:due|마감)::)\s*(\d{4}-\d{2}-\d{2})\]?/u
/** 할 일의 기한(📅 2026-12-30, [due:: …])을 이 앱의 모양( >2026-12-30)으로 */
export function dueDates(md: string): string {
  const edits: Edit[] = []
  for (const { line, at } of codeFree(md)) {
    if (!/^[ \t>]*(?:[-*+]|\d+[.)]) \[ \] /.test(line)) continue
    const m = DAY.exec(line)
    if (m) edits.push({ from: at, to: at + line.length, text: `${(line.slice(0, m.index) + line.slice(m.index + m[0].length)).trimEnd()} >${m[1]}` })
  }
  return applyEdits(md, edits)
}
