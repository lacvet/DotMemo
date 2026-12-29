/** 덮는 창의 작은 도우미. 빨리 떠야 해서 React를 읽지 않는다 */
type Attrs = Record<string, string | number | boolean | null | undefined>
type Child = Node | string | null | false | undefined

/** 태그 하나. 값이 null이나 false인 속성은 적지 않고, true면 이름만 적는다 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  set(el, attrs)
  el.append(...children.filter((c): c is Node | string => !!c))
  return el
}
export function set(el: Element, attrs: Attrs): void {
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) el.removeAttribute(k)
    else el.setAttribute(k, v === true ? '' : String(v))
  }
}
const SVG = 'http://www.w3.org/2000/svg'
export function svg(tag: string, attrs: Attrs = {}, ...children: Node[]): SVGElement {
  const el = document.createElementNS(SVG, tag)
  set(el, attrs)
  el.append(...children)
  return el
}
