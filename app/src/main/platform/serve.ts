/**
 * 화면이 읽는 첨부와 영상. 소리와 영상은 파일의 일부만 달라고 한다(Range).
 * 파일을 그대로 넘기면 일부라는 답(206)이 없어 재생하는 자리를 옮길 수 없으므로, 일부를 달라고 하면 여기서 그만큼만 흘려 읽는다
 */
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname } from 'node:path'
import { Readable } from 'node:stream'
import { pathToFileURL } from 'node:url'
import { net } from 'electron'

const TYPES: Record<string, string> = {
  '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac', '.aac': 'audio/aac', '.weba': 'audio/webm',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.ogv': 'video/ogg'
}

/** 'bytes=100-' → 읽을 곳(양 끝을 담는다). 여러 곳을 한꺼번에 달라고 하거나 모르는 모양이면 null, 파일을 벗어나면 'out' */
export function rangeOf(header: string | null, size: number): { start: number; end: number } | 'out' | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '')
  if (!m || (!m[1] && !m[2])) return null
  const [from, to] = [m[1], m[2]]
  // 'bytes=-500'은 끝의 500바이트다
  const start = from ? Number(from) : Math.max(0, size - Number(to))
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1
  return start > end || start >= size ? 'out' : { start, end }
}
export async function serve(file: string, headers: Headers): Promise<Response> {
  const type = TYPES[extname(file).toLowerCase()]
  const size = type && headers.has('range') ? await stat(file).then((s) => s.size, () => null) : null
  const part = size === null ? null : rangeOf(headers.get('range'), size)
  if (!type || size === null || part === null) return net.fetch(pathToFileURL(file).href, { headers })
  if (part === 'out') return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } })
  const body = Readable.toWeb(createReadStream(file, part)) as ReadableStream
  return new Response(body, { status: 206, headers: { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': String(part.end - part.start + 1), 'content-range': `bytes ${part.start}-${part.end}/${size}` } })
}
