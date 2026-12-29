/** 가린 그림을 저장하기 전에 보이는 글. 남는 것을 남지 않는다고 하지 않는지 본다 */
import { describe, expect, it } from 'vitest'
import { type Left, leftNote } from '../../../../src/renderer/src/features/tools/common/annotate/left'

const note = (o: Partial<Left> = {}): string => leftNote({ shared: false, same: [], blurs: false, backup: false, sync: { status: 'off', resume: null }, ...o })

describe('원래 그림이 남는 곳', () => {
  it('백업도 맞추기도 쓰지 않으면 가져온 파일과 예전 폴더만 적는다', () => {
    expect(note()).toContain('바꾸기 전 파일은 첨부와 휴지통에 남기지 않습니다.')
    expect(note()).toContain('· 그림을 가져온 원래 파일')
    expect(note()).not.toMatch(/백업|맞추기|모자이크|다른 기록/)
  })
  it('맞추기를 껐어도 폴더가 남아 있으면 적는다', () => {
    for (const sync of [{ status: 'ok', resume: null }, { status: 'off', resume: '/공유' }] as const) expect(note({ sync })).toContain('· 맞추기 폴더와 다른 컴퓨터')
    expect(note({ backup: true })).toContain('· 이미 만든 백업 파일')
  })
  it('같은 그림이 앱에 더 있으면 남지 않는다고 하지 않고, 어디에 있는지 적는다', () => {
    const same = [{ fileName: '그림.png', entryTitle: '회의', trashed: false }, { fileName: '그림.png', entryTitle: '', trashed: true }]
    const text = note({ same })
    expect(text).not.toContain('남기지 않습니다')
    expect(text).toContain('· 그림.png (‘회의’의 첨부)\n· 그림.png (‘제목 없음’의 첨부 휴지통)')
    expect(note({ same: Array.from({ length: 8 }, () => same[0]!) })).toContain('· 그 밖에 3개')
  })
  it('모자이크는 맞혀 볼 수 있다고 알린다', () => expect(note({ blurs: true })).toContain('모자이크한 글자는 맞혀 볼 수 있습니다'))
})
