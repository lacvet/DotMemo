/** Word: 본문, 머리글, 바닥글, 각주, 메모. 지운 글과 글상자의 두 번째 사본은 건너뛴다 */
import type { FilePlaceKind } from '../../../../shared/file-search'
import { type Office, withOffice } from './office'
import { placed, type Reader } from './part'
import type { XmlHandlers } from './xml'

/** 변경 추적으로 지운 글, 옮기기 전의 글, 글상자를 모르는 프로그램에 주는 같은 글 */
const SKIPPED = new Set(['del', 'moveFrom', 'Fallback'])
const SPACES = new Set(['tab', 'br', 'cr'])
/** 문단 하나가 이보다 길면 나눠 내보낸다. 줄 바꿈 없는 큰 문서가 메모리에 쌓이지 않게 한다 */
const LONG = 64_000

const STORIES: readonly (readonly [FilePlaceKind, RegExp])[] = [
  ['body', /^word\/document\d*\.xml$/], ['header', /^word\/header\d*\.xml$/], ['footer', /^word\/footer\d*\.xml$/],
  ['note', /^word\/(footnotes|endnotes)\.xml$/], ['comment', /^word\/comments\.xml$/]
]

/** 부분 하나의 문단을 차례로 */
function paragraphs(emit: (line: string) => void): XmlHandlers & { end(): void } {
  /** 글상자는 문단 안에 문단이 있다 */
  const open: string[] = []
  let skip = 0
  let run = 0
  let inText = false
  const flush = (text: string): void => { if (text.trim()) emit(text.trim()) }
  const add = (text: string): void => {
    if (!open.length) open.push('')
    const i = open.length - 1
    open[i] += text
    if (open[i]!.length > LONG) { flush(open[i]!); open[i] = '' }
  }
  return {
    open(name) {
      if (skip) skip++
      else if (SKIPPED.has(name)) skip = 1
      else if (name === 'p') open.push('')
      else if (name === 'r') run++
      else if (name === 't') inText = true
      else if (run && SPACES.has(name)) add(' ')
      else if (run && name === 'noBreakHyphen') add('-')
    },
    text(t) { if (inText && !skip) add(t) },
    close(name) {
      if (skip) skip--
      else if (name === 't') inText = false
      else if (name === 'r') run--
      else if (name === 'p') flush(open.pop() ?? '')
    },
    end() { for (const text of open.splice(0).reverse()) flush(text) }
  }
}

async function read(office: Office, out: Parameters<Reader>[1]): Promise<void> {
  for (const [place, pattern] of STORIES) {
    const chunks = placed(out, { place })
    /** 첫 쪽, 짝수 쪽의 머리글은 같은 글일 때가 많다 */
    const seen = new Set<string>()
    let going = true
    for (const name of office.names.filter((n) => pattern.test(n)).sort()) {
      const lines: string[] = []
      const whole = place === 'header' || place === 'footer'
      const walk = paragraphs((line) => {
        if (whole) lines.push(line)
        else if (going) going = chunks.line(line)
      })
      await office.xml(name, walk, () => !going)
      walk.end()
      if (whole && lines.length && !seen.has(lines.join('\n'))) {
        seen.add(lines.join('\n'))
        for (const line of lines) going &&= chunks.line(line)
      }
      if (!going) return
    }
    if (!chunks.end()) return
  }
}

export const readDocx: Reader = (file, out) => withOffice(file, (office) => read(office, out))
