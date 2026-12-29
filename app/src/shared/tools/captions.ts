/** 자막 파일(SRT, VTT)을 읽고 쓴다. 시각은 프로젝트와 같이 1초를 9만으로 나눈 정수다 */
import { SECOND } from './video-project'

export interface Cue {
  from: number
  to: number
  text: string
}
export type CaptionFile = 'srt' | 'vtt'
export const CAPTION_FILES: readonly CaptionFile[] = ['srt', 'vtt']

/** 글의 바이트를 읽는다. UTF-8이 아니면 한글 윈도우의 예전 글자로 읽는다 */
export function textOf(bytes: Uint8Array): string {
  const [a, b] = bytes
  if (a === 0xff && b === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (a === 0xfe && b === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('euc-kr').decode(bytes)
  }
}

/** 00:01:02,500 --> 00:01:04,000. 시간과 소수는 없을 수 있고, 소수점은 점으로도 적는다 */
const ONE = String.raw`(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?`
const TIMES = new RegExp(String.raw`^\s*${ONE}\s*-->\s*${ONE}(?!\d)`)
/** 꾸미는 태그. <Enter>나 <주의>처럼 글로 쓴 것은 남긴다 */
const TAGS = /<\/?(?:i|b|u|s|c|v|font|lang|ruby|rt|rp|span)(?:[ .][^<>\n]{0,200})?>|<(?:\d+:)?\d{2}:\d{2}\.\d{3}>|\{\\[^{}\n]{0,200}\}/gi
const NAMES: Record<string, string> = { amp: '&', lt: '<', gt: '>', nbsp: ' ', lrm: '', rlm: '' }

const ticksOf = (h = '0', m = '0', s = '0', f = ''): number => (Number(h) * 3600 + Number(m) * 60 + Number(s)) * SECOND + Number(f.padEnd(3, '0')) * (SECOND / 1000)
function plain(rows: readonly string[], web: boolean): string {
  const text = rows.join('\n').replace(/<br ?\/?>/gi, '\n').replace(TAGS, '')
  return (web ? text.replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g, (_, name: string) => NAMES[name]!) : text).trim()
}
/** 시각 줄을 찾고, 빈 줄이나 다음 시각 줄(과 그 앞의 번호) 앞까지를 글로 본다. 번호와 빈 줄이 없는 파일도 읽는다 */
export function readCues(file: string): Cue[] {
  const rows = file.replace(/^\ufeff/, '').split(/\r\n|\r|\n/)
  const web = /^WEBVTT(\s|$)/.test(rows[0] ?? '')
  const out: Cue[] = []
  let i = 0
  while (i < rows.length) {
    // 메모에 적어 둔 시각은 자막이 아니다
    if (web && /^(NOTE|STYLE|REGION)(\s|$)/.test(rows[i]!)) {
      while (i < rows.length && rows[i]!.trim()) i++
      continue
    }
    const t = TIMES.exec(rows[i++]!)
    if (!t) continue
    const body: string[] = []
    while (i < rows.length && rows[i]!.trim() && !TIMES.test(rows[i]!)) body.push(rows[i++]!)
    // 빈 줄 없이 이어지면 다음 것의 번호가 글 끝에 붙어 있다
    if (i < rows.length && rows[i]!.trim() && /^\s*\d+\s*$/.test(body.at(-1) ?? '')) body.pop()
    const [from, to, text] = [ticksOf(t[1], t[2], t[3], t[4]), ticksOf(t[5], t[6], t[7], t[8]), plain(body, web)]
    if (text && to > from) out.push({ from, to, text })
  }
  return out
}

function stamp(t: number, dot: string): string {
  const ms = Math.round(t / (SECOND / 1000))
  const two = (n: number): string => String(n).padStart(2, '0')
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)}${dot}${String(ms % 1000).padStart(3, '0')}`
}
/** 빈 줄은 자막을 끝내고, 화살표는 시각 줄로 읽힌다 */
const safe = (text: string): string => text.split(/\r\n|\r|\n/).filter((x) => x.trim()).join('\n').replaceAll('-->', '→')
/** SRT는 예전 재생기가 한글을 알아보게 BOM과 CRLF로 적는다 */
export function writeCues(cues: readonly Cue[], as: CaptionFile): string {
  const all = cues.map((c) => ({ ...c, text: safe(c.text) })).filter((c) => c.text)
  if (as === 'srt') return `\ufeff${all.map((c, i) => `${i + 1}\n${stamp(c.from, ',')} --> ${stamp(c.to, ',')}\n${c.text}\n`).join('\n').replaceAll('\n', '\r\n')}`
  const web = (x: string): string => x.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return `WEBVTT\n\n${all.map((c) => `${stamp(c.from, '.')} --> ${stamp(c.to, '.')}\n${web(c.text)}\n`).join('\n')}`
}
