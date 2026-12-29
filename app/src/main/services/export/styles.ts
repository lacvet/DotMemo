/** 내보내기 스타일. 앞의 네 가지는 구버전 ExportStyleService와 같은 id와 모양이다. */
import { type Msg, trLater } from '../../../shared/i18n'
import { localCss } from '../../../shared/i18n/fonts'
const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif"
const MONO = "'Cascadia Code', Consolas, 'SF Mono', Menlo, D2Coding, monospace"

const DEFAULT = `
body { font-family: ${SANS}; max-width: 800px; margin: 40px auto; padding: 0 24px; line-height: 1.7; color: #1a1a2e; background: #ffffff; }
h1, h2, h3 { color: #0f3460; }
code { background: #f4f4f8; padding: 2px 6px; border-radius: 4px; font-family: ${MONO}; font-size: 0.9em; }
pre code { display: block; padding: 16px; overflow-x: auto; background: #1a1a2e; color: #e2e8f0; border-radius: 8px; }
blockquote { border-left: 4px solid #7c3aed; margin: 0; padding: 8px 16px; background: #f5f0ff; border-radius: 0 6px 6px 0; }
hr { border: none; border-top: 1px solid #e2e8f0; margin: 24px 0; }
table { border-collapse: collapse; width: 100%; margin: 16px 0; }
th, td { border: 1px solid #e2e8f0; padding: 8px 12px; text-align: left; }
th { background: #f8f9fa; font-weight: 600; }
.meta { color: #888; font-size: 0.85em; margin-bottom: 32px; }
img { max-width: 100%; border-radius: 8px; }`
const DARK = `
body { font-family: ${SANS}; max-width: 800px; margin: 40px auto; padding: 0 24px; line-height: 1.7; color: #e2e8f0; background: #0f172a; }
h1, h2, h3 { color: #a78bfa; }
code { background: #1e293b; padding: 2px 6px; border-radius: 4px; font-family: ${MONO}; font-size: 0.9em; color: #38bdf8; }
pre code { display: block; padding: 16px; overflow-x: auto; background: #1e293b; color: #e2e8f0; border-radius: 8px; }
blockquote { border-left: 4px solid #7c3aed; margin: 0; padding: 8px 16px; background: #1e1b4b; border-radius: 0 6px 6px 0; }
hr { border: none; border-top: 1px solid #334155; margin: 24px 0; }
table { border-collapse: collapse; width: 100%; margin: 16px 0; }
th, td { border: 1px solid #334155; padding: 8px 12px; text-align: left; }
th { background: #1e293b; font-weight: 600; }
.meta { color: #94a3b8; font-size: 0.85em; margin-bottom: 32px; }
a { color: #818cf8; } img { max-width: 100%; border-radius: 8px; }`
const MINIMAL = `
body { font-family: Georgia, 'Times New Roman', 'Malgun Gothic', 'Apple SD Gothic Neo', serif; max-width: 680px; margin: 60px auto; padding: 0 20px; line-height: 1.8; color: #333; background: #fff; }
h1 { font-size: 1.8em; border-bottom: 1px solid #ddd; padding-bottom: 8px; } h2 { font-size: 1.4em; } h3 { font-size: 1.2em; }
code { background: #f5f5f5; padding: 1px 4px; border-radius: 3px; font-family: ${MONO}; font-size: 0.85em; }
pre code { display: block; padding: 12px; overflow-x: auto; background: #f5f5f5; border-radius: 4px; border: 1px solid #ddd; }
blockquote { border-left: 3px solid #999; margin: 0; padding: 4px 16px; color: #666; font-style: italic; }
hr { border: none; border-top: 1px solid #ddd; margin: 32px 0; }
table { border-collapse: collapse; width: 100%; margin: 16px 0; }
th, td { border: 1px solid #ddd; padding: 6px 10px; } th { background: #fafafa; }
.meta { color: #999; font-size: 0.85em; margin-bottom: 24px; } img { max-width: 100%; }`
const TECHNICAL = `
body { font-family: 'Segoe UI', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; max-width: 900px; margin: 30px auto; padding: 0 32px; line-height: 1.65; color: #24292e; background: #fff; }
h1, h2, h3 { color: #0366d6; border-bottom: 1px solid #eaecef; padding-bottom: 6px; }
code { background: #f6f8fa; padding: 2px 6px; border-radius: 4px; font-family: ${MONO}; font-size: 0.88em; }
pre code { display: block; padding: 16px; overflow-x: auto; background: #24292e; color: #e1e4e8; border-radius: 6px; line-height: 1.5; }
blockquote { border-left: 4px solid #0366d6; margin: 0; padding: 8px 16px; background: #f1f8ff; border-radius: 0 4px 4px 0; }
hr { border: none; border-top: 1px solid #eaecef; margin: 24px 0; }
table { border-collapse: collapse; width: 100%; margin: 16px 0; font-size: 0.95em; }
th, td { border: 1px solid #dfe2e5; padding: 8px 14px; text-align: left; } th { background: #f6f8fa; font-weight: 600; }
.meta { color: #6a737d; font-size: 0.85em; margin-bottom: 24px; border-left: 3px solid #0366d6; padding-left: 10px; }
img { max-width: 100%; border-radius: 4px; border: 1px solid #dfe2e5; }`

export const STYLES: Record<string, { name: Msg; css: string; dark: boolean; lightCode?: boolean }> = {
  default: { name: trLater('기본 (라이트)'), css: DEFAULT, dark: false },
  dark: { name: trLater('다크 모드'), css: DARK, dark: true },
  minimal: { name: trLater('미니멀'), css: MINIMAL, dark: false, lightCode: true },
  technical: { name: trLater('기술 문서'), css: TECHNICAL, dark: false }
}

/** 콜아웃·체크리스트·수식처럼 네 스타일이 함께 쓰는 규칙 */
const COMMON = `
body { overflow-wrap: anywhere; word-break: keep-all; }
pre { margin: 16px 0; tab-size: 4; } pre code { white-space: pre-wrap; word-break: normal; }
.callout { --c: 59 130 246; border-left: 4px solid rgb(var(--c)); background: rgb(var(--c) / 0.1); border-radius: 0 6px 6px 0; padding: 8px 16px; margin: 16px 0; }
.callout-title { font-weight: 600; margin: 4px 0; } .callout > :last-child { margin-bottom: 4px; }
.callout-note { --c: 56 154 240; } .callout-tip { --c: 56 178 96; } .callout-warning { --c: 240 160 32; } .callout-caution { --c: 224 64 64; }
.callout-important { --c: 160 80 208; } .callout-danger { --c: 239 68 68; } .callout-success { --c: 16 185 129; }
.task-list-item { list-style: none; } .task-list-item > input, .task-list-item > p > input { margin: 0 8px 0 -21px; vertical-align: -1px; }
.task-list-item.done { text-decoration: line-through; opacity: 0.6; }
.due { font-size: 0.8em; padding: 1px 6px; border-radius: 4px; background: rgb(124 58 237 / 0.12); white-space: nowrap; display: inline-block; }
.finished { background: rgb(107 114 128 / 0.12); }
mark { background: #ffe066; color: #1a1a2e; padding: 0 2px; border-radius: 2px; }
kbd { border: 1px solid #aaa; border-bottom-width: 2px; border-radius: 4px; padding: 0 5px; font-size: 0.85em; }
.wiki { font-weight: 500; } .block-ref { border-left: 3px solid #7c3aed; padding-left: 8px; }
.image { display: inline-block; max-width: 100%; } .image.align-center { display: block; text-align: center; } .image.align-right { display: block; text-align: right; }
.missing, .external-image { color: #888; font-size: 0.9em; }
.math-display { display: block; text-align: center; margin: 16px 0; overflow-x: auto; } math { font-size: 1.15em; font-family: 'Cambria Math', 'STIX Two Math', 'Latin Modern Math', math; } .math-error { color: #c0392b; }
.mermaid { text-align: center; }
details { border: 1px solid rgb(128 128 128 / 0.3); border-radius: 6px; padding: 8px 16px; margin: 16px 0; } summary { cursor: pointer; font-weight: 600; }
.footnotes { margin-top: 40px; border-top: 1px solid rgb(128 128 128 / 0.3); font-size: 0.9em; } .footnotes h2 { font-size: 1.1em; }
article + article { margin-top: 56px; padding-top: 32px; border-top: 2px solid rgb(128 128 128 / 0.3); }
.hljs-comment, .hljs-quote { color: #8b949e; font-style: italic; } .hljs-keyword, .hljs-selector-tag, .hljs-type { color: #ff9492; } .hljs-string, .hljs-regexp { color: #a5d6ff; }
.hljs-number, .hljs-literal, .hljs-attr, .hljs-attribute, .hljs-symbol { color: #91cbff; } .hljs-title, .hljs-section, .hljs-name { color: #dbb7ff; } .hljs-built_in, .hljs-variable, .hljs-template-variable { color: #ffb757; }
@media print {
  body { max-width: none; margin: 0; padding: 0 1px; font-size: 10.5pt; } * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  h1, h2, h3, h4, h5, h6 { break-after: avoid; } tr, img, .callout-title { break-inside: avoid; } thead { display: table-header-group; }
  article + article { break-before: page; margin-top: 0; padding-top: 0; border-top: none; }
}`
const LIGHT_CODE = `
.hljs-comment, .hljs-quote { color: #6a737d; } .hljs-keyword, .hljs-selector-tag, .hljs-type { color: #c5221f; } .hljs-string, .hljs-regexp { color: #0a5c36; }
.hljs-number, .hljs-literal, .hljs-attr, .hljs-attribute, .hljs-symbol { color: #0550ae; } .hljs-title, .hljs-section, .hljs-name { color: #6f42c1; } .hljs-built_in, .hljs-variable, .hljs-template-variable { color: #953800; }`

/** 사용자 CSS에서 바깥 주소를 부르거나 style 밖으로 나가는 부분을 없앤다 */
export function safeCss(css: string): string {
  return css.replace(/<\/?style[^>]*>/gi, '').replace(/<\//g, '').replace(/@import[^;]*;?/gi, '').replace(/url\(\s*(?!["']?data:)[^)]*\)/gi, 'none').replace(/image-set\([^)]*\)/gi, 'none')
}

export function styleCss(id: string, custom: string): { css: string; dark: boolean } {
  const s = STYLES[id]
  if (!s && custom.trim()) return { css: localCss(COMMON) + safeCss(custom), dark: false }
  const use = s ?? STYLES['default']!
  return { css: localCss(use.css + COMMON) + (use.lightCode ? LIGHT_CODE : ''), dark: use.dark }
}
