/** 코드 색칠(highlight.js). 코드 블록이 처음 보일 때 불러온다 */
import { common, createLowlight } from 'lowlight'

const lowlight = createLowlight(common)
type Hast = ReturnType<typeof lowlight.highlight>['children'][number]

/** [시작, 끝, 클래스] 목록. 모르는 언어면 비어 있다 */
export function paint(code: string, lang: string): [number, number, string][] {
  if (!lowlight.registered(lang)) return []
  const out: [number, number, string][] = []
  let at = 0
  const walk = (nodes: readonly Hast[], cls: string): void => {
    for (const n of nodes) {
      if (n.type === 'text') {
        if (cls) out.push([at, at + n.value.length, cls])
        at += n.value.length
      } else if (n.type === 'element') walk(n.children as Hast[], (n.properties['className'] as string[] | undefined)?.join(' ') ?? cls)
    }
  }
  walk(lowlight.highlight(lang, code).children, '')
  return out
}
