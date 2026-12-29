import { getSchema } from '@tiptap/core'
import { EditorState, type Transaction } from '@tiptap/pm/state'
import type { Node } from '@tiptap/pm/model'
import { describe, expect, test } from 'vitest'
import { MarkdownDoc } from '../../../src/renderer/src/features/editor/engine'
import { parseSource } from '../../../src/renderer/src/features/editor/engine/blocks'
import { canon } from '../../../src/renderer/src/features/editor/engine/canon'
import { splitLines } from '../../../src/renderer/src/features/editor/engine/lines'
import { schemaExtensions } from '../../../src/renderer/src/features/editor/schema'
import { FIXTURES } from './fixtures'

/** 실행마다 같은 난수 (mulberry32) */
const random = (seed: number) => (n: number): number => {
  seed = (seed + 0x6d2b79f5) | 0
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
  return ((x ^ (x >>> 14)) >>> 0) % n
}
const schema = getSchema(schemaExtensions)
const open = (src: string): { d: MarkdownDoc; run: (f: (tr: Transaction, doc: Node) => void) => string; doc: () => Node } => {
  const d = new MarkdownDoc(schema, src)
  let state = EditorState.create({ doc: d.doc })
  return {
    d,
    doc: () => state.doc,
    run(f) {
      const tr = state.tr
      f(tr, state.doc)
      state = state.apply(tr)
      state.doc.check()
      return d.serialize(state.doc)
    }
  }
}
/** 원문을 최상위 블록 단위로 나눈 조각 */
const chunks = (src: string): { raw: string; from: number; to: number }[] => {
  const lines = splitLines(src)
  const at = [0]
  for (const l of lines) at.push(at.at(-1)! + l.t.length + l.e.length)
  return parseSource(src).map((b) => {
    const to = at[b.e]! - lines[b.e - 1]!.e.length
    return { raw: src.slice(at[b.s]!, to), from: at[b.s]!, to }
  })
}
const posOf = (doc: Node, i: number): number => {
  let p = 0
  for (let k = 0; k < i; k++) p += doc.child(k).nodeSize
  return p
}
const solidIndex = (doc: Node): number[] => Array.from({ length: doc.childCount }, (_, i) => i).filter((i) => !(doc.child(i).type.name === 'paragraph' && !doc.child(i).content.size))

describe('INV-1 원문 유지', () => {
  test.each(FIXTURES)('%s', (_n, src) => {
    const d = new MarkdownDoc(schema, src)
    d.doc.check()
    expect(d.serialize(d.doc)).toBe(src)
  })
  test('임의 문자열', () => {
    const parts = ['# ', '- ', '  ', '\t', '> ', '\n', '\r\n', '\r', '```', '|', '---', '가', 'a', '*', '**', '$', '$$', '[[', ']]', '[', '](', ')', '<details>', '</details>', '<summary>x</summary>', '<!--', '-->', '1. ', '[ ] ', '\\', '`', ':::', '&amp;', '~~', '==', '    ']
    const rnd = random(7)
    for (let i = 0; i < 4000; i++) {
      const src = Array.from({ length: rnd(24) }, () => parts[rnd(parts.length)]).join('')
      const d = new MarkdownDoc(schema, src)
      d.doc.check()
      expect(d.serialize(d.doc)).toBe(src)
    }
  })
})

describe('INV-3 편집한 블록 밖의 바이트 유지', () => {
  test.each(FIXTURES.filter(([, s]) => s.trim()))('%s', (_n, src) => {
    const { doc } = open(src)
    const cs = chunks(src)
    const solid = solidIndex(doc())
    expect(solid.length).toBe(cs.length)
    solid.forEach((at, i) => {
      const e = open(src)
      const start = posOf(doc(), at)
      const spots: number[] = []
      doc().child(at).descendants((n, p) => {
        if (n.isTextblock) spots.push(start + 1 + p + 1)
      })
      if (doc().child(at).isTextblock) spots.push(start + 1)
      for (const pos of spots) {
        const out = e.run((tr) => tr.insertText('가', pos))
        const c = cs[i]!
        expect(out.slice(0, c.from), `${i} 앞`).toBe(src.slice(0, c.from))
        expect(out.slice(out.length - (src.length - c.to)), `${i} 뒤`).toBe(src.slice(c.to))
        expect(out).not.toBe(src)
        // 원문 블록은 글자를 고치면 다른 문법이 되는 것이 정상이다
        if (doc().child(at).type.name !== 'rawBlock') expect(canon(new MarkdownDoc(schema, out).doc), `${i} 다시 읽기\n${out.slice(c.from, out.length - (src.length - c.to))}`).toBe(canon(e.doc()))
        expect(e.run((tr) => tr.delete(pos, pos + 1))).toBe(src)
      }
    })
  })
})

describe('블록 이동·삭제·복제', () => {
  test.each(FIXTURES.filter(([, s]) => s.trim()))('%s', (_n, src) => {
    const base = open(src).doc()
    const solid = solidIndex(base)
    const cs = chunks(src)
    const back = (out: string): Node => new MarkdownDoc(schema, out).doc
    const shape = (doc: Node): string[] => solidIndex(doc)
      .map((i) => canon(doc.child(i)))
      .filter((c) => !c.includes('<!-- -->'))
    solid.forEach((at, k) => {
      const from = posOf(base, at)
      const node = base.child(at)
      // 삭제: 남은 블록의 원문은 그대로 있고 옆 블록과 합쳐지지 않는다
      let e = open(src)
      let out = e.run((tr) => tr.delete(from, from + node.nodeSize))
      let pos = 0
      cs.forEach((c, i) => {
        if (i === k) return
        const hit = out.indexOf(c.raw, pos)
        expect(hit, `${k} 삭제 후 ${i}\n${out}`).toBeGreaterThanOrEqual(0)
        pos = hit + c.raw.length
      })
      const refs = /^ {0,3}\[[^\]]+\]:/m.test(src)
      if (!refs) expect(shape(back(out)), `${k} 삭제\n${out}`).toEqual(shape(e.doc()))
      // 맨 앞으로 이동
      if (k) {
        e = open(src)
        out = e.run((tr) => tr.delete(from, from + node.nodeSize).insert(0, node))
        for (const c of cs) expect(out).toContain(c.raw)
        if (!refs && node.type.name !== 'rawBlock' && base.child(solid[0]!).type.name !== 'rawBlock') expect(shape(back(out)), `${k} 이동\n${out}`).toEqual(shape(e.doc()))
        // 되돌리면 처음과 같다
        expect(e.run((tr) => tr.delete(0, node.nodeSize).insert(from, node))).toBe(src)
      }
      // 복제
      e = open(src)
      out = e.run((tr) => tr.insert(from + node.nodeSize, node))
      if (node.type.name !== 'rawBlock') expect(shape(back(out)), `${k} 복제\n${out}`).toEqual(shape(e.doc()))
    })
  })
})

const N = schema.nodes
const M = schema.marks
const t = (s: string, ...marks: string[]): Node => schema.text(s, marks.map((m) => M[m]!.create()))
const p = (...c: (Node | string)[]): Node => N['paragraph']!.create(null, c.map((x) => (typeof x === 'string' ? t(x) : x)))

describe('새로 쓴 글', () => {
  const write = (nodes: Node[]): string => new MarkdownDoc(schema, '').serialize(N['doc']!.create(null, nodes))
  const br = (): Node => N['hardBreak']!.create()
  const cases: [string, Node[], string][] = [
    ['평문은 이스케이프하지 않는다', [p('3 * 4 = 12, a_b_c, 1~2일, #태그, [대괄호], (괄호) 100% & <3')], '3 * 4 = 12, a_b_c, 1~2일, #태그, [대괄호], (괄호) 100% & <3'],
    ['제목처럼 보이는 글', [p('# 제목 아님')], '\\# 제목 아님'],
    ['목록처럼 보이는 글', [p('- 목록 아님')], '\\- 목록 아님'],
    ['번호처럼 보이는 글', [p('1. 번호 아님')], '1\\. 번호 아님'],
    ['별표 글자', [p('*강조 아님*')], '\\*강조 아님\\*'],
    ['위키링크처럼 보이는 글', [p('[[링크 아님]]')], '\\[\\[링크 아님]]'],
    ['조사가 붙은 굵게', [p(t('중요(필수)', 'bold'), '를 본다')], '**중요(필수)**를 본다'],
    ['굵게 안의 기울임', [p(t('굵게 ', 'bold'), t('둘 다', 'bold', 'italic'), t(' 굵게', 'bold'))], '**굵게 *둘 다* 굵게**'],
    ['끝 공백은 서식 밖으로', [p(t('굵게 ', 'bold'), '뒤')], '**굵게** 뒤'],
    ['백틱이 든 코드', [p(t('a`b', 'code'))], '``a`b``'],
    ['줄바꿈', [p('첫 줄', br(), '둘째 줄')], '첫 줄\n둘째 줄'],
    ['줄바꿈 뒤 목록 기호', [p('첫 줄', br(), '- 둘째 줄')], '첫 줄\n\\- 둘째 줄'],
    ['문단 사이 빈 문단', [p('가'), p(), p('나')], '가\n\n\n나'],
    ['문단 두 개', [p('가'), p('나')], '가\n\n나'],
    ['맨 끝 빈 문단은 버린다', [p('가'), p()], '가'],
    ['맨 앞 빈 문단', [p(), p('가')], '\n가'],
    ['체크리스트', [N['bulletList']!.create(null, [N['listItem']!.create({ checked: ' ' }, p('할 일')), N['listItem']!.create({ checked: 'x' }, p('한 일'))])], '- [ ] 할 일\n- [x] 한 일'],
    ['중첩 목록', [N['orderedList']!.create(null, [N['listItem']!.create(null, [p('하나'), N['bulletList']!.create(null, [N['listItem']!.create(null, p('안'))])]), N['listItem']!.create(null, p('둘'))])], '1. 하나\n   - 안\n2. 둘'],
    ['항목 안 문단 두 개', [N['bulletList']!.create(null, [N['listItem']!.create(null, [p('가'), p('나')])])], '- 가\n\n  나'],
    ['평문 목록 항목의 대괄호', [N['bulletList']!.create(null, [N['listItem']!.create(null, p('[x] 글자'))])], '- \\[x] 글자'],
    ['백틱이 든 코드 블록', [N['codeBlock']!.create({ info: 'md' }, t('```\n안\n```'))], '````md\n```\n안\n```\n````'],
    ['콜아웃', [N['callout']!.create({ kind: 'TIP' }, [p('내용')])], '> 💡 **TIP**\n> \n> 내용'],
    ['인용', [N['blockquote']!.create(null, [p('가'), p('나')])], '> 가\n>\n> 나'],
    ['토글', [N['details']!.create({ open: true }, [N['detailsSummary']!.create(null, t('제목')), N['detailsContent']!.create(null, p('내용'))])], '<details open>\n<summary>제목</summary>\n\n내용\n\n</details>'],
    ['수식', [N['mathBlock']!.create({ tex: 'a+b' })], '$$\na+b\n$$'],
    ['이미지 폭과 정렬', [p(N['image']!.create({ alt: '그림', dest: 'id/a b.png', width: 300, align: 'center' }))], '![그림|center](<id/a b.png#snotion-width=300>)'],
    ['어두운 화면에서 뒤집을 이미지', [p(N['image']!.create({ alt: '그림', dest: 'id/a.png', align: 'center', invert: true }))], '![그림|invert|center](id/a.png)'],
    ['설명이 없는 뒤집을 이미지', [p(N['image']!.create({ dest: 'id/a.png', invert: true }))], '![|invert](id/a.png)']
  ]
  test.each(cases)('%s', (_n, nodes, want) => {
    const out = write(nodes)
    expect(out).toBe(want)
    const again = new MarkdownDoc(schema, out)
    const trimmed = [...nodes]
    while (trimmed.length > 1 && !trimmed.at(-1)!.content.size && trimmed.at(-1)!.type.name === 'paragraph') trimmed.pop()
    expect(canon(again.doc)).toBe(canon(N['doc']!.create(null, trimmed)))
  })
  test('임의 글자는 같은 글자로 다시 읽힌다', () => {
    const parts = ['*', '**', '_', '`', '[', ']', '(', ')', '#', ' ', '가', 'a', '1', '. ', '- ', '> ', '|', '\\', '$', '~', '~~', '==', '&amp;', '<b>', '</b>', '!', 'https://a.b', 'www.x.y', '[[', ']]', '((abcdef))', '+', '^', ':', '[^1]', '<!--', '-->', '  ']
    const rnd = random(11)
    const names = ['', '', 'bold', 'italic', 'strike', 'highlight']
    let bad = 0
    const samples: string[] = []
    for (let i = 0; i < 6000; i++) {
      const runs = Array.from({ length: 1 + rnd(3) }, () => {
        const s = Array.from({ length: 1 + rnd(6) }, () => parts[rnd(parts.length)]).join('')
        const m = names[rnd(names.length)]!
        return m ? t(s, m) : t(s)
      })
      const n = p(...runs)
      if (!n.textContent.trim()) continue
      const out = write([n])
      const got = new MarkdownDoc(schema, out).doc
      // 줄 양끝 공백과 서식 경계의 공백은 Markdown으로 나타낼 수 없다
      if (got.childCount !== 1 || got.textContent.replace(/[\s\u00a0]+/g, ' ').trim() !== n.textContent.replace(/[\s\u00a0]+/g, ' ').trim()) {
        bad++
        if (samples.length < 12) samples.push(JSON.stringify([n.toString(), out, got.toString()]))
      }
    }
    expect(samples.join('\n')).toBe('')
    expect(bad).toBe(0)
  })
})
