/** 클립보드에서 읽은 것을 남길 것, 가릴 것, 숨길 것, 넘어갈 것으로 나눈다. 표시가 있으면 내용을 읽지 않는다 */
import { findPrivate, maskPrivate } from '../privacy'
import { PRIVACY_KINDS, type PrivacyKind } from '../privacy-kinds'
import { CLIP_LIMITS, type ClipKind, type ClipSource, type NewClip, type Picture } from '../tools/clips'
import { marked } from './marks'
import { looksSecret } from './secret'

/** 가리는 번호. 휴대전화 번호는 옮겨 적으려고 복사하는 일이 많아 뺀다 */
export const MASKED_KINDS: ReadonlySet<PrivacyKind> = new Set(PRIVACY_KINDS.map((k) => k.id).filter((k) => k !== 'mobile'))

/** 'number'는 글 전체가 번호 하나, 'address'는 주소 안의 번호다. 가린 글이 쓸모없거나 가릴 수 없어 남기지 않는다 */
export type Skipped = 'marked' | 'file' | 'empty' | 'large' | 'number' | 'address'
export type Sorted =
  | { type: 'keep'; clip: NewClip; picture?: Picture }
  /** 비밀번호로 보인다. 메모리에만 잠깐 둔다. 파일과 로그에 적지 않는다 */
  | { type: 'hide'; text: string }
  | { type: 'skip'; why: Skipped }

export interface SortOptions {
  today: string
  /** 그림도 모은다 */
  images: boolean
  /** 읽는 데 오래 걸린 날에는 글만 읽는다. 서식을 읽지 않는다 */
  plain?: boolean
  kinds?: ReadonlySet<PrivacyKind>
  /** 이미 받아 둔 형식 목록. 다시 견주려는 쪽이 준다 */
  formats?: readonly string[]
}

const skip = (why: Skipped): Sorted => ({ type: 'skip', why })

/** 주소가 모두 file:이면 복사한 파일이다. 브라우저에서 복사한 링크에도 이 형식이 있다. 읽지 못하면 파일로 본다 */
async function files(source: ClipSource): Promise<boolean> {
  const list = await source.uris().catch(() => '')
  return list.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#')).every((line) => /^file:/i.test(line))
}

function kindOf(text: string, html: string): ClipKind {
  if (/^https?:\/\/\S+$/i.test(text.trim())) return 'link'
  if (!text.includes('\t')) return 'text'
  if (/<table[\s>]/i.test(html)) return 'table'
  const tabs = text.replace(/\n+$/, '').split('\n').map((line) => line.split('\t').length)
  return tabs.length > 1 && tabs.every((n) => n > 1 && n === tabs[0]) ? 'table' : 'text'
}

/** 개인정보 번호를 가린 것. 가린 글이 쓸모없거나 가릴 수 없으면 남기지 않는 까닭 */
function mask(text: string, o: Pick<SortOptions, 'kinds' | 'today'>): NewClip | 'address' | 'number' {
  const kinds = o.kinds ?? MASKED_KINDS
  const found = findPrivate(text, o.today).filter((f) => kinds.has(f.kind))
  if (found.some((f) => f.fixed)) return 'address'
  const one = found.length === 1 && !text.slice(0, found[0]!.from).trim() && !text.slice(found[0]!.to).trim()
  if (one) return 'number'
  if (!found.length) return { kind: 'text', text }
  return { kind: 'text', text: maskPrivate(text, kinds, o.today), masked: true }
}

/** 설정에서 휴대전화 번호도 가리기로 했으면 일곱 종류를 모두 가린다 */
export const kindsOf = (mobile: boolean): ReadonlySet<PrivacyKind> => (mobile ? new Set(PRIVACY_KINDS.map((k) => k.id)) : MASKED_KINDS)

/** 비밀번호로 보인 것을 사용자가 남길 때. 개인정보 번호는 그래도 가리고, 가릴 수 없으면 null */
export function keptText(text: string, today: string, kinds?: ReadonlySet<PrivacyKind>): NewClip | null {
  const clip = mask(text, { today, kinds })
  return typeof clip === 'string' ? null : { ...clip, kind: kindOf(text, '') }
}

async function words(source: ClipSource, formats: readonly string[], text: string, o: SortOptions): Promise<Sorted> {
  if (text.length > CLIP_LIMITS.text) return skip('large')
  if (looksSecret(text)) return { type: 'hide', text }
  const clip = mask(text, o)
  if (typeof clip === 'string') return skip(clip)
  // 큰 글의 서식은 읽지 않는다. 만드는 프로그램이 멈출 수 있다
  const rich = !o.plain && formats.includes('text/html') && new TextEncoder().encode(text).length <= CLIP_LIMITS.htmlAfter ? await source.html() : ''
  clip.kind = kindOf(text, rich)
  // 서식에는 가리기 전의 번호가 있다. 글에 없는 번호가 서식에만 있을 수도 있다
  const kinds = o.kinds ?? MASKED_KINDS
  if (!clip.masked && rich && rich.length <= CLIP_LIMITS.html && !findPrivate(rich, o.today).some((f) => kinds.has(f.kind))) clip.html = rich
  return { type: 'keep', clip }
}

/**
 * 읽는 사이에 클립보드가 바뀌었는지. 형식 목록을 새로 받아 표시를 다시 본다.
 * 알림이 늦으면 표시가 없던 때의 목록을 보고 비밀번호 앱의 글을 읽을 수 있다
 */
export async function moved(source: ClipSource, before: readonly string[]): Promise<boolean> {
  const now = await source.formats()
  if (now.length !== before.length || now.some((type, i) => type !== before[i])) return true
  return marked(now, (type) => source.flag(type))
}

export async function sortClip(source: ClipSource, o: SortOptions): Promise<Sorted> {
  const formats = o.formats ?? (await source.formats())
  if (await marked(formats, (type) => source.flag(type))) return skip('marked')
  // 복사한 파일의 자리에는 고객과 과제 이름이 들어 있다
  if (formats.includes('text/uri-list') && (await files(source))) return skip('file')
  const text = formats.includes('text/plain') ? await source.text() : ''
  if (text.trim()) return words(source, formats, text, o)
  if (!o.images || !formats.includes('image/png')) return skip('empty')
  const picture = await source.image()
  if (!picture) return skip('empty')
  if (picture.png.length > CLIP_LIMITS.image || picture.width * picture.height > CLIP_LIMITS.pixels) return skip('large')
  return { type: 'keep', clip: { kind: 'image', text: '' }, picture }
}
