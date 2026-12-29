import { toHtml } from 'hast-util-to-html'
import { el, type HRoot, isEl, textOf } from './hast'
import { sameTitle } from '../../../shared/day-title'
import { lang } from '../../../shared/i18n'
import { fullDate } from '../../../shared/i18n/dates'
import { safeCss, styleCss } from './styles'

export interface RenderedEntry {
  id: string
  title: string
  date: string
  body: HRoot
}
export const koreanDate = (d: string): string => (lang() === 'ko' ? d.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$1년 $2월 $3일') : fullDate(d.slice(0, 10)))

/** 본문이 제목과 같은 H1로 시작하면 제목이 두 번 보이므로 하나를 뺀다 */
export function dropSameTitle(body: HRoot, title: string): void {
  const i = body.children.findIndex((c) => c.type !== 'text' || c.value.trim())
  const first = body.children[i]
  if (isEl(first, 'h1') && sameTitle(textOf(first), title)) body.children.splice(i, 1)
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** 파일 하나로 완결된 HTML. CSP로 스크립트와 외부 요청을 모두 막는다. */
export function toDocument(entries: RenderedEntry[], o: { title: string; styleId: string; customCss: string; previewCss: string }): string {
  const { css } = styleCss(o.styleId, o.customCss)
  const body = entries.map((e) => el('article', entries.length > 1 ? { id: `entry-${e.id}` } : {}, [
    ...(e.title ? [el('h1', {}, [e.title])] : []), ...(e.date ? [el('p', { className: ['meta'] }, [koreanDate(e.date)])] : []), ...e.body.children
  ]))
  return `<!DOCTYPE html>
<html lang="${lang()}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="referrer" content="no-referrer">
<title>${esc(o.title)}</title>
<style>${css}</style>
${o.previewCss ? `<style>${safeCss(o.previewCss)}</style>\n` : ''}</head>
<body>
${toHtml({ type: 'root', children: body } as never)}
</body>
</html>
`
}
