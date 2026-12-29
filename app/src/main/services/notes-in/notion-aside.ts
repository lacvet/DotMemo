/** Notion의 콜아웃(<aside>)을 이 앱의 콜아웃으로 */
export const applyAside = (md: string): string =>
  md.replace(/^<aside>\s*\n([\s\S]*?)\n\s*<\/aside>[ \t]*$/gm, (_, inner: string) => `> [!note]\n${inner.trim().split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n')}`)
