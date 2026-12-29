/** XML을 흘려 읽는다. 이름은 접두어(w:, a:, x:)를 떼고 준다 */
import { Parser } from 'htmlparser2'
import { ReadFailure } from './part'

export interface XmlHandlers {
  open?(name: string, attrs: Readonly<Record<string, string>>): void
  text?(text: string): void
  /** cut: 닫는 표시 없이 파일이 끝났다 */
  close?(name: string, cut: boolean): void
}

const local = (name: string): string => name.slice(name.indexOf(':') + 1)

const decoderFor = (head: Buffer): TextDecoder =>
  new TextDecoder(head[0] === 0xff && head[1] === 0xfe ? 'utf-16le' : head[0] === 0xfe && head[1] === 0xff ? 'utf-16be' : 'utf-8')

/** stopped가 true가 되면 남은 것을 읽지 않는다. doctype: 문서 형식 선언이 있어도 읽는다(선언은 따르지 않는다) */
export async function walkXml(source: AsyncIterable<Buffer>, on: XmlHandlers, stopped: () => boolean = () => false, doctype = false): Promise<void> {
  const parser = new Parser(
    {
      onopentag: (name, attrs) => on.open?.(local(name), attrs), ontext: (t) => on.text?.(t), onclosetag: (name, cut) => on.close?.(local(name), cut),
      // Office는 문서 형식 선언을 쓰지 않는다. 있으면 읽지 않는다
      onprocessinginstruction: (name) => { if (name.toLowerCase() === '!doctype' && !doctype) throw new ReadFailure('broken') }
    },
    { xmlMode: true, decodeEntities: true }
  )
  let decoder: TextDecoder | null = null
  for await (const chunk of source) {
    decoder ??= decoderFor(chunk)
    parser.write(decoder.decode(chunk, { stream: true }))
    if (stopped()) return
  }
  parser.end()
}
