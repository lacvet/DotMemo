/** 코드를 문법 나무로 읽어 옮길 글(tr, trLater, trRich)과 남은 한글을 찾는다. 빌드와 검사가 함께 쓴다 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSync } from 'vite'

/** trAll은 안에 든 한글이 모두 키다 */
export const CALLS = ['tr', 'trLater', 'trRich', 'trAll'] as const
export type Call = (typeof CALLS)[number]
export interface Used { key: string; call: Call; line: number; /** 함수 밖에서 불렀다. 그때는 언어를 아직 모른다 */ early: boolean }
export interface Left { text: string; line: number; kind: 'text' | 'pattern'; /** 부른 함수의 이름. 'console.error' 같은 것 */ into: string }
export interface Scan { file: string; used: Used[]; left: Left[]; /** 첫 인자가 글자가 아닌 tr. trLater의 값만 올 수 있다 */ loose: number[]; /** memo로 감쌌는데 useLang을 부르지 않는 컴포넌트의 줄 */ deaf: number[] }

// biome-ignore lint/suspicious/noExplicitAny: 문법 나무는 종류마다 모양이 다르다
type Node = any
const HANGUL = /[ㄱ-ㅎㅏ-ㅣ가-힣]/
const nameOf = (n: Node): string => n?.type === 'Identifier' ? n.name : n?.type === 'MemberExpression' ? `${nameOf(n.object)}.${n.property.name ?? ''}` : ''
const isCall = (x: string): x is Call => (CALLS as readonly string[]).includes(x)
const isFn = (n: Node): boolean => n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression' || n.type === 'FunctionDeclaration'

export function scan(file: string, code: string): Scan {
  const out: Scan = { file, used: [], left: [], loose: [], deaf: [] }
  if (!HANGUL.test(code) && !/\btr(Later|Rich|All)?[(<]/.test(code)) return out
  const { program, errors } = parseSync(file, code, { lang: file.endsWith('x') ? 'tsx' : 'ts' })
  if (errors.length) throw new Error(`${file}: ${errors[0]!.message}`)
  const starts = [0]
  for (let i = code.indexOf('\n'); i >= 0; i = code.indexOf('\n', i + 1)) starts.push(i + 1)
  const line = (at: number): number => { let n = starts.length; while (starts[n - 1]! > at) n--; return n }
  const leave = (n: Node, text: string, into: string, kind: Left['kind'] = 'text'): void => { if (HANGUL.test(text)) out.left.push({ text, line: line(n.start), kind, into }) }

  const walk = (n: Node, deep: number, into: string): void => {
    if (Array.isArray(n)) { for (const x of n) walk(x, deep, into); return }
    if (!n || typeof n !== 'object' || !n.type) return
    if (n.type === 'Literal') return leave(n, n.regex ? n.regex.pattern : typeof n.value === 'string' ? n.value : '', into, n.regex && 'pattern')
    if (n.type === 'TemplateElement') return leave(n, n.value.cooked ?? n.value.raw, into)
    if (n.type === 'JSXText') return leave(n, n.value.trim(), into)
    if (n.type === 'CallExpression' || n.type === 'NewExpression') {
      const name = nameOf(n.callee)
      if (isCall(name)) {
        const [first, ...rest] = n.arguments
        if (name === 'trAll') {
          const inner = out.left.length
          walk(first, deep, into)
          for (const l of out.left.splice(inner)) out.used.push({ key: l.text, call: name, line: l.line, early: false })
          return
        }
        if (first?.type === 'Literal' && typeof first.value === 'string') {
          out.used.push({ key: first.value, call: name, line: line(n.start), early: !deep && name !== 'trLater' })
          return walk(rest, deep, into)
        }
        if (name === 'tr') out.loose.push(line(n.start))
        return walk(n.arguments, deep, into)
      }
      if (/(^|\.)memo$/.test(name) && !/\buseLang\(\)/.test(code.slice(n.start, n.end))) {
        const body = code.slice(n.start, n.end)
        if (/\btr(Rich)?\(/.test(body)) out.deaf.push(line(n.start))
      }
      walk(n.callee, deep, into)
      return walk(n.arguments, deep, name || into)
    }
    // 클래스의 칸은 객체를 만들 때 채운다
    const next = deep + (isFn(n) || (n.type === 'PropertyDefinition' && !n.static) ? 1 : 0)
    for (const k of Object.keys(n)) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k], next, into)
  }
  walk(program, 0, '')
  return out
}

/** root 아래의 코드 전부. 글 묶음 자신은 빼고 읽는다 */
export function scanAll(root: string, only: (file: string) => boolean = () => true): Scan[] {
  return (readdirSync(root, { recursive: true }) as string[])
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => /\.tsx?$/.test(f) && !/\.d\.ts$/.test(f) && !f.startsWith('shared/i18n/texts/') && only(f))
    .sort()
    .map((f) => scan(f, readFileSync(join(root, f), 'utf8')))
}
