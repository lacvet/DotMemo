import { describe, expect, it } from 'vitest'
import { isFileLink, pastedFile, readFileLink, readServers } from '../../../src/shared/file-link'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

describe('파일 경로와 주소', () => {
  it('드라이브, 공유 폴더, 맥 경로를 표준 주소로 적는다', () => {
    const href = (p: string): string | undefined => readFileLink(p)?.href
    expect(href('C:\\업무\\견적서.xlsx')).toBe('file:///C:/업무/견적서.xlsx')
    expect(href('d:/업무/견적서.xlsx')).toBe('file:///D:/업무/견적서.xlsx')
    expect(href('\\\\server\\share\\견적서.xlsx')).toBe('file://server/share/견적서.xlsx')
    expect(href('/Users/kim/문서/견적서.xlsx')).toBe('file:///Users/kim/문서/견적서.xlsx')
    expect(href('C:\\업무\\견적 (최종) #2 100%.xlsx')).toBe('file:///C:/업무/견적%20%28최종%29%20%232%20100%25.xlsx')
    expect(href('C:\\R&D\\a&copy;b.txt')).toBe('file:///C:/R&D/a%26copy;b.txt')
  })
  it('주소로 바꿨다가 읽으면 같은 경로다', () => {
    const names = ['견적서.xlsx', '견적 (1).xlsx', 'C#.txt', '100%.txt', '%20.txt', '가 나+다=라.md', "it's [초안] `x`.txt", '회의_2026_*없음'.replace('*', ''), '보고서.xlsx'.normalize('NFD'), 'a\u00a0b.txt', '가격$표$.xlsx', '~$임시.docx']
    for (const n of names) {
      for (const p of [`C:\\업무 폴더\\${n}`, `\\\\nas-01.corp\\공유 자료\\${n}`, `/Users/kim/업무 폴더/${n}`, `/Volumes/공유/${n}`]) {
        const place = readFileLink(p)!
        expect(place.path, p).toBe(p)
        expect(readFileLink(place.href), p).toEqual(place)
        expect(place.href, p).not.toMatch(/[\s()<>[\]`|"\\]/)
      }
    }
  })
  it('여러 모양의 file: 주소를 읽는다', () => {
    const path = (h: string): string | null => readFileLink(h)?.path ?? null
    expect(path('file:///C:/a%20b.txt')).toBe('C:\\a b.txt')
    expect(path('file://C:/a.txt')).toBe('C:\\a.txt')
    expect(path('FILE:///c:\\a\\b.txt')).toBe('C:\\a\\b.txt')
    expect(path('file://localhost/C:/a.txt')).toBe('C:\\a.txt')
    expect(path('file:////server/share/a.txt')).toBe('\\\\server\\share\\a.txt')
    expect(path('file://///server/share/a.txt')).toBe('\\\\server\\share\\a.txt')
    expect(path('file:///Users/kim/a.txt')).toBe('/Users/kim/a.txt')
    expect(path('file:///C:/a.pdf#page=3')).toBe('C:\\a.pdf')
    expect(path('file:///C:/업무/')).toBe('C:\\업무\\')
    expect(readFileLink('file://Server/share/a.txt')).toMatchObject({ server: 'server', name: 'a.txt', os: 'win' })
    expect(readFileLink('C:\\업무\\')?.name).toBe('업무')
  })
  it('장치, 숨은 스트림, 위로 올라가는 경로는 읽지 않는다', () => {
    for (const h of ['\\\\?\\C:\\a.txt', '\\\\.\\pipe\\x', 'file:////./pipe/x', 'C:\\a.txt:b.exe', 'C:\\a\\..\\b.txt', 'file:///C:/a/%2e%2e/b.txt', 'file:///C:/a%00.txt', 'file:', 'file:///', 'file:///C:/', 'file://server', '\\\\server', 'C:', '/회의', '/Users/kim', 'https://a.b/c', '견적서.xlsx'])
      expect(readFileLink(h), h).toBeNull()
  })
  it('숨겨 적은 서버도 서버로 읽는다', () => {
    for (const h of ['file:%2F%2Fevil/share/a.txt', 'file:%5C%5Cevil%5Cshare%5Ca.txt', 'file:\\\\evil\\share\\a.txt', 'file:////evil%5Cshare/a.txt']) {
      const p = readFileLink(h)
      if (p) expect(p.server, h).toBe('evil')
    }
    // 서버로 읽지 못한 것이 이 컴퓨터의 윈도우 파일로 바뀌지는 않는다
    expect(readFileLink('file:///%5C%5Cevil%5Cshare')).toBeNull()
  })
  it('첨부의 옛 주소는 파일 링크가 아니고, 읽을 수 없는 file: 주소는 기록 제목이 아니다', () => {
    for (const h of [`file:///C:/Users/kim/AppData/Roaming/SNotion/attachments/${ID}/a.png`, `C:\\SNotion\\attachments\\${ID}\\a (1).png`, `${ID}/a.png`, '견적서', '/회의', 'https://a.b']) expect(isFileLink(h), h).toBe(false)
    for (const h of ['file:///C:/업무/a.xlsx', 'file://server/share/attachments/2026/a.xlsx', 'C:\\업무\\a.xlsx', 'file:', 'file:///C:/a/../b']) expect(isFileLink(h), h).toBe(true)
  })
})

describe('경로 붙여 넣기', () => {
  it('경로 한 줄만 파일로 본다', () => {
    const name = (t: string, mac = false): string | undefined => pastedFile(t, mac)?.name
    expect(name('"C:\\업무\\견적서 (최종).xlsx"')).toBe('견적서 (최종).xlsx')
    expect(name('C:\\업무\\견적서.xlsx\r\n')).toBe('견적서.xlsx')
    expect(name('\\\\server\\share\\2026 v1.2 최종.xlsx')).toBe('2026 v1.2 최종.xlsx')
    expect(name('\\\\server\\share\\2026.07 회의')).toBe('2026.07 회의')
    expect(name('file:///C:/a%20b.txt')).toBe('a b.txt')
    expect(name('/Users/kim/a.txt', true)).toBe('a.txt')
  })
  it('여러 줄, 문장, 명령, 다른 운영체제의 짧은 경로는 글이다', () => {
    for (const t of ['C:\\a.txt\nC:\\b.txt', '"C:\\a.txt"\r\n"C:\\b.txt"', 'C:\\업무\\견적서.xlsx 확인 바람', 'C:\\> dir', 'C:\\', '/Users/kim/a.txt', '경로: C:\\a.txt', '', '"', 'C:\\a.txt | more'])
      expect(pastedFile(t, false), t).toBeNull()
  })
})

it('허용한 서버 목록은 깨진 값이어도 읽는다', () => {
  expect(readServers('["nas","filesrv"]')).toEqual(['nas', 'filesrv'])
  for (const bad of [undefined, '', '{', 'null', '{"a":1}', '3']) expect(readServers(bad), String(bad)).toEqual([])
  expect(readServers('["nas",1,null]')).toEqual(['nas'])
})
