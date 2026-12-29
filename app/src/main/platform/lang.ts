/** 앱의 언어. 설정을 읽어 정하고, 글을 읽은 뒤 창과 메뉴에 알린다 */
import { app } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isLang, type Lang, LANG_KEY, localeOf, readLang } from '../../shared/i18n/langs'
import { lang, setTexts } from '../../shared/i18n'
import { ENV, readTexts } from './lang-env'

/** 시험은 이 값으로 시스템의 언어를 정한다 */
const system = (): string[] => process.env['SNOTION_SYSTEM_LANG']?.split(',') ?? app.getPreferredSystemLanguages()

/** 지난번에 쓴 언어. DB를 열기 전에 뜨는 창이 쓴다 */
const lastFile = (): string => join(app.getPath('userData'), 'language')
function last(): Lang | null {
  try {
    const x = readFileSync(lastFile(), 'utf8').trim()
    return isLang(x) ? x : null
  } catch {
    return null
  }
}
function remember(next: Lang): void {
  if (last() === next) return
  try {
    mkdirSync(dirname(lastFile()), { recursive: true })
    writeFileSync(lastFile(), next)
  } catch (e) {
    console.error('언어를 적어 두지 못했습니다', e)
  }
}

/**
 * Chromium이 그리는 글(날짜와 시각의 입력칸, 그 달력). 입력칸은 그 칸에 적은 lang을 따른다.
 * 거기서 여는 달력의 '오늘' 같은 글은 앱을 켤 때 정해지므로 지난번에 쓴 언어를 넘긴다.
 * 앱이 준비되기 전에 부른다
 */
export function speakChromium(): void {
  app.commandLine.appendSwitch('enable-blink-features', 'LangAttributeAwareFormControlUI')
  const past = last()
  if (past) app.commandLine.appendSwitch('lang', localeOf(past))
}

/** 다른 언어의 글을 읽는 사이에 또 바꾸면 나중 것만 남긴다 */
let wanted: Lang = 'ko'
/** 바뀌었으면 true */
export async function applyLang(next: Lang): Promise<boolean> {
  wanted = next
  if (next === lang()) return false
  const texts = await readTexts(next)
  if (wanted !== next) return false
  setTexts(next, texts)
  process.env[ENV] = next
  return true
}
/** DB를 열기 전. 데이터가 이미 있는데 적어 둔 언어가 없으면 한국어만 있던 때부터 쓰던 사람이다 */
export const startLang = (hasData: boolean): Promise<boolean> => applyLang(last() ?? readLang(hasData ? undefined : 'system', system()))
export async function settingLang(settings: Readonly<Record<string, string | undefined>>): Promise<boolean> {
  const next = readLang(settings[LANG_KEY], system())
  remember(next)
  return applyLang(next)
}
