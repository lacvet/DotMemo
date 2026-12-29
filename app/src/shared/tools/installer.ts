/** 등록 표에서 윈도우 설치 스크립트의 도구 목록(build/tools.nsh)을 만든다. 앱에는 들어가지 않고 시험만 부른다. 하는 일은 build/installer.nsh에 있다 */
import { lang, setTexts, tr } from '../i18n'
import { type Lang, LANGS } from '../i18n/langs'
import * as tables from '../i18n/texts/all'
import type { TextTable } from '../i18n/texts'
import { titleOf } from './alone'
import type { ToolDef } from './registry'

/** NSIS가 언어를 세는 번호. electron-builder.yml의 installerLanguages와 같은 언어여야 한다 */
export const LCID: Record<Lang, number> = { ko: 1042, en: 1033, ja: 1041, 'zh-Hans': 2052, vi: 1066 }

/** NSIS에서 뜻이 있는 글자를 그대로 적는다 */
const text = (s: string): string => `"${s.replace(/\$/g, '$$$$').replace(/"/g, '$\\"').replace(/[\r\n]+/g, ' ')}"`

/** 언어마다의 글 */
function inEach(read: () => string): [Lang, string][] {
  const before = lang()
  const rows: TextTable[] = Object.values(tables)
  try {
    return LANGS.map(({ id }) => {
      setTexts(id, id === 'ko' ? {} : Object.assign({}, ...rows.map((t) => Object.fromEntries(Object.entries(t).map(([k, row]) => [k, row[id]])))))
      return [id, read()]
    })
  } finally {
    setTexts(before)
  }
}

export function toolsNsh(tools: readonly ToolDef[]): string {
  const alone = tools.flatMap((t) => (t.alone ? [{ t, opens: t.alone.opens }] : []))
  const each = (line: (id: string, x: (typeof alone)[number]) => string[]): string[] => alone.flatMap((x) => line(text(x.t.id), x))
  const say = (name: string, read: () => string): string[] => inEach(read).map(([l, s]) => `  LangString ${name} ${LCID[l]} ${text(s)}`)
  return [
    '; 등록 표(src/shared/tools/registry.ts)에서 만든 파일이라 손으로 고치지 않는다',
    '; 다시 만들기: npx vitest run tests/unit/tools/installer.test.ts -u',
    '!macro toolsTexts',
    ...each((_, { t, opens }) => [
      ...say(`toolTitle_${t.id}`, () => titleOf(t)),
      ...say(`toolNote_${t.id}`, () => tr(t.note)),
      ...(opens ? say(`toolKind_${t.id}`, () => tr(opens.name)) : [])
    ]),
    '!macroend',
    '!macro toolsInstall',
    ...each((id, { t, opens }) => [
      `  !insertmacro toolKnown ${id}`,
      ...[...new Set(inEach(() => titleOf(t)).map(([, s]) => s))].map((s) => `  !insertmacro toolKeep ${text(s)}`),
      `  !insertmacro toolShortcut ${id}`,
      ...(opens ? [`  !insertmacro toolOpens ${id}`, ...opens.extensions.map((x) => `  !insertmacro toolExtension ${id} ${text(x)}`)] : [])
    ]),
    '!macroend',
    '!macro toolsUninstall',
    ...each((id, { opens }) => [
      `  !insertmacro toolUnShortcut ${id}`,
      ...(opens ? [`  !insertmacro toolUnOpens ${id}`, ...opens.extensions.map((x) => `  !insertmacro toolUnExtension ${id} ${text(x)}`)] : [])
    ]),
    '!macroend',
    ''
  ].join('\n')
}
