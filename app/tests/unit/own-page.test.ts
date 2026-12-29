import { describe, expect, it } from 'vitest'
import { isOwnPage } from '../../src/main/own-page'

describe('앱에 든 화면인지 보기', () => {
  const file = 'C:\\Users\\ABCDEF~1\\AppData\\Local\\Temp\\[업무] 1^2\\resources\\app.asar\\out\\renderer\\index.html'
  const url = `${new URL('file:///C:/Users/ABCDEF~1/AppData/Local/Temp/[업무] 1^2/resources/app.asar/out/renderer/index.html').href}#entry/1`
  it('짧은 이름, 대괄호, 한글, 빈칸이 든 폴더에서도 알아본다', () => {
    expect(url).toContain('ABCDEF~1')
    expect(isOwnPage(url, file, true)).toBe(true)
    expect(isOwnPage(url.replace('file:///C:', 'file:///c:'), file, true)).toBe(true)
    expect(isOwnPage('file:///Apps/t~1/[a]/index.html#capture', '/Apps/t~1/[a]/index.html', false)).toBe(true)
  })
  it('다른 파일과 다른 주소는 받지 않는다', () => {
    for (const bad of ['', 'about:blank', 'https://example.com/index.html', url.replace('index.html', 'index.html.x'), url.replace('/renderer/', '/other/'), 'file://server/share/index.html'])
      expect(isOwnPage(bad, file, true)).toBe(false)
    expect(isOwnPage('file:///Apps/index.htmlx', '/Apps/index.html', false)).toBe(false)
  })
})
