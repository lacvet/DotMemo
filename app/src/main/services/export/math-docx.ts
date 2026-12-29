/** MathML 트리 → Word 수식. 다루지 못하는 구조는 null을 돌려 원문을 쓰게 한다. */
import { Math as DocxMath, MathCurlyBrackets, MathFraction, MathLimitLower, MathLimitUpper, MathRadical, MathRoundBrackets, MathRun, MathSquareBrackets, MathSubScript, MathSubSuperScript, MathSum, MathSuperScript, type MathComponent } from 'docx'
import { type HEl, type HNode, isEl, textOf } from './hast'

class Unsupported extends Error {}
const kids = (e: HEl): HEl[] => e.children.filter((c): c is HEl => isEl(c))

function list(nodes: HNode[]): MathComponent[] {
  const out: MathComponent[] = []
  const els = nodes.filter((n): n is HEl => isEl(n))
  for (let i = 0; i < els.length; i++) {
    const e = els[i]!
    // 큰 연산자(∑ ∏ ∫)는 뒤따르는 항까지 한 덩어리로 묶어야 Word가 제 모양으로 그린다
    const [base, a, b] = kids(e)
    if (['munderover', 'msubsup', 'munder', 'msub'].includes(e.tagName) && base && /^[∑]$/.test(textOf(base).trim())) {
      const both = e.tagName === 'munderover' || e.tagName === 'msubsup'
      out.push(new MathSum({ children: list(els.slice(i + 1)), ...(a && { subScript: one(a) }), ...(both && b && { superScript: one(b) }) }))
      return out
    }
    out.push(...one(e))
  }
  return out
}
function one(e: HEl): MathComponent[] {
  const c = kids(e)
  switch (e.tagName) {
    case 'semantics': return one(c[0]!)
    case 'math': case 'mrow': case 'mstyle': case 'mpadded': case 'mphantom': {
      const open = c[0] && c[0].tagName === 'mo' ? textOf(c[0]) : ''
      const close = c.at(-1)?.tagName === 'mo' ? textOf(c.at(-1)!) : ''
      const inner = (): MathComponent[] => list(c.slice(1, -1))
      if (e.tagName === 'mrow' && c.length > 2) {
        if (open === '(' && close === ')') return [new MathRoundBrackets({ children: inner() })]
        if (open === '[' && close === ']') return [new MathSquareBrackets({ children: inner() })]
        if (open === '{' && close === '}') return [new MathCurlyBrackets({ children: inner() })]
      }
      return list(e.children)
    }
    case 'mi': case 'mn': case 'mo': case 'mtext': case 'ms': {
      const t = textOf(e).replace(/[\u2061\u2062\u2063\u200b]/g, '')
      return t ? [new MathRun(t)] : []
    }
    case 'mspace': return [new MathRun(' ')]
    case 'annotation': return []
    case 'mfrac': return [new MathFraction({ numerator: one(c[0]!), denominator: one(c[1]!) })]
    case 'msqrt': return [new MathRadical({ children: list(e.children) })]
    case 'mroot': return [new MathRadical({ children: one(c[0]!), degree: one(c[1]!) })]
    case 'msup': return [new MathSuperScript({ children: one(c[0]!), superScript: one(c[1]!) })]
    case 'msub': return [new MathSubScript({ children: one(c[0]!), subScript: one(c[1]!) })]
    case 'msubsup': case 'munderover': return [new MathSubSuperScript({ children: one(c[0]!), subScript: one(c[1]!), superScript: one(c[2]!) })]
    case 'munder': return [new MathLimitLower({ children: one(c[0]!), limit: one(c[1]!) })]
    case 'mover': return [new MathLimitUpper({ children: one(c[0]!), limit: one(c[1]!) })]
    default: throw new Unsupported(e.tagName) // 행렬(mtable) 등
  }
}
export function toDocxMath(nodes: HNode[]): DocxMath | null {
  const root = nodes.find((n) => isEl(n, 'math')) as HEl | undefined
  if (!root) return null
  try {
    return new DocxMath({ children: one(root) })
  } catch (e) {
    if (e instanceof Unsupported) return null
    throw e
  }
}
