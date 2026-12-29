/** 파일을 저장하지 못한 까닭의 글 */
import { describe, expect, it } from 'vitest'
import { saveFailure } from '../../../src/main/services/save-failure'

const fail = (code: string, path = '/낼 곳/.회의록.docx.1.tmp'): NodeJS.ErrnoException => Object.assign(new Error(`${code}: 원래 글`), { code, path })
const said = (code: string, path?: string): string | undefined => saveFailure(fail(code, path), '/낼 곳/회의록.docx', '/낼 곳/.회의록.docx.1.tmp')?.message

describe('저장 실패의 글', () => {
  it('폴더가 없어졌거나, 쓸 수 없는 곳이거나, 공간이 모자라면 말로 알리고 파일 이름을 적는다', () => {
    expect(said('ENOENT')).toBe('파일이나 폴더를 찾을 수 없습니다. 회의록.docx')
    for (const code of ['EACCES', 'EPERM', 'EBUSY', 'EROFS']) expect(said(code)).toBe('파일을 저장할 수 없습니다. 다른 프로그램에서 열려 있거나 쓰기 권한이 없습니다. 회의록.docx')
    for (const code of ['ENOSPC', 'EDQUOT']) expect(said(code)).toBe('디스크의 남은 공간이 모자랍니다. 회의록.docx')
  })
  it('담을 파일이 없어진 것은 낼 곳의 일로 말하지 않고, 모르는 오류는 그대로 둔다', () => {
    expect(said('ENOENT', '/첨부/사진.png')).toBeUndefined()
    expect(said('EIO')).toBeUndefined()
  })
})
