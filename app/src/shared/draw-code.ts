/**
 * 본문에 적은 SVG나 HTML 코드를 그림 한 장(SVG)으로 바꾼다. 본문의 화면과 내보내기가 함께 쓴다.
 * 그림으로만 보이므로 스크립트가 돌지 않고, 바깥의 그림이나 글꼴을 불러오지 않으며, 누를 수도 없다.
 */
export type DrawKind = 'svg' | 'html'
export interface Drawn {
  svg: string
  width: number
  height: number
}

/** 코드 블록으로 적었을 때 그림으로 그릴 것인지. 코드 조각을 설명하려고 적은 HTML은 글로 둔다 */
export function drawKind(lang: string, code: string): DrawKind | null {
  if (/^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*|<!DOCTYPE svg[^>]*>\s*)*<svg[\s>]/i.test(code)) return ['svg', 'html', 'xml', ''].includes(lang) ? 'svg' : null
  return (lang === 'html' || lang === 'htm') && styled(code) ? 'html' : null
}
/** 모양을 정한 HTML인지. 본문에 바로 적은 HTML도 이때만 그림으로 그린다. 나머지는 글로 보이는 것이 낫다 */
export const styled = (html: string): boolean =>
  /<(?:style|svg|body|html)[\s>]/i.test(html) || /\sstyle\s*=\s*["'][^"']*(?:display|position|flex|grid|border|background|box-shadow|transform)\s*[:-]/i.test(html)

/**
 * 그림으로 만든다. 보일 것이 없으면 null.
 * 내보내기 창은 이 함수를 글로 바꿔 실행하므로, 밖에 있는 것을 쓰지 않는다.
 */
export async function drawCode(kind: DrawKind, code: string, width: number): Promise<Drawn | null> {
  const clean = (xml: string): string => [...xml].filter((c) => c >= ' ' || c === '\n' || c === '\t').join('')
  if (code.length > 2_000_000) return null
  // 화면에 붙지 않은 문서에서 스크립트와 바깥 주소를 먼저 떼어 낸다
  // 누르면 하는 일(onclick 같은 것)은 읽기만 해도 막았다는 오류가 남으므로 글에서 미리 뺀다. 남은 것은 아래에서 다시 뺀다
  const calm = code.replace(/<[a-z][^>]*>/gi, (tag) => tag.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, ''))
  const given = new DOMParser().parseFromString(calm, 'text/html')
  for (const x of given.querySelectorAll('script,iframe,object,embed,link,meta,base,noscript,template,title')) if (x.localName !== 'title' || !x.closest('svg')) x.remove()
  const inside = (css: string): string => css.replace(/@import[^;]*;?/gi, '').replace(/url\(\s*(?!["']?\s*(?:data:|#))[^)]*\)/gi, 'none')
  for (const x of given.querySelectorAll('style')) x.textContent = inside(x.textContent ?? '')
  for (const x of given.querySelectorAll('*'))
    for (const { name, value } of [...x.attributes]) {
      if (/^on/i.test(name) || (/(?:^|:)(?:src|srcset|href|background|poster|action|data)$/i.test(name) && !/^\s*(?:data:image\/|#)/i.test(value))) x.removeAttribute(name)
      else if (/url\(/i.test(value)) x.setAttribute(name, inside(value))
    }
  if (kind === 'svg') {
    const el = given.querySelector('svg')
    if (!el) return null
    const side = (name: string): number => Number(/^\s*([\d.]+)(?:px)?\s*$/.exec(el.getAttribute(name) ?? '')?.[1] ?? 0)
    const box = (el.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number)
    const [bw, bh] = [box[2]! > 0 ? box[2]! : 300, box[3]! > 0 ? box[3]! : 150]
    const [w, h] = [side('width'), side('height')]
    const wide = w || (h ? (h * bw) / bh : bw)
    const high = h || (wide * bh) / bw
    el.setAttribute('width', String(wide))
    el.setAttribute('height', String(high))
    return { svg: clean(new XMLSerializer().serializeToString(el)), width: wide, height: high }
  }
  // 크기는 보이지 않는 틀에서 잰다. 틀에서는 스크립트가 돌지 않고, 바깥의 것을 불러오지 않는다
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-same-origin')
  frame.style.cssText = `position:fixed;left:-99999px;top:0;width:${width}px;height:10px;border:0;visibility:hidden`
  frame.srcdoc = `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">${given.documentElement.outerHTML}`
  try {
    await new Promise<void>((done) => {
      frame.onload = () => done()
      setTimeout(done, 3000)
      document.body.append(frame)
    })
    const doc = frame.contentDocument
    if (!doc?.body) return null
    for (const x of doc.querySelectorAll('meta')) x.remove()
    if (!doc.body.innerText.trim() && !doc.body.querySelector('svg,img,hr,table')) return null
    const root = doc.documentElement
    const wide = Math.min(4000, Math.max(width, root.scrollWidth))
    // 틀의 높이만큼 늘어나는 것이 있어도 내용의 끝까지는 보이게 한다
    const high = Math.min(16_000, Math.max(root.scrollHeight, Math.ceil(doc.body.getBoundingClientRect().bottom)))
    const page = clean(new XMLSerializer().serializeToString(root))
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}"><foreignObject width="100%" height="100%">${page}</foreignObject></svg>`, width: wide, height: high }
  } finally {
    frame.remove()
  }
}
