import { pbkdf2Sync } from 'node:crypto'
import { chmodSync, existsSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LockService } from '../../../src/main/services/lock'
import { attachmentFile, canOpen } from '../../../src/main/services/open-file'
import { overview, streaks } from '../../../src/main/services/stats/overview'
import { related } from '../../../src/main/services/stats/related'
import { report } from '../../../src/main/services/stats/report'
import { wordFrequency } from '../../../src/main/services/stats/words'
import { fill, openCore, PNG, tempDir } from './helpers'

/** EncryptionService.cs의 HashPassword와 같은 계산 */
const legacyFile = (password: string): Buffer => {
  const salt = Buffer.from('000102030405060708090a0b0c0d0e0f', 'hex')
  return Buffer.concat([salt, pbkdf2Sync(Buffer.from(password, 'utf8'), salt, 100_000, 32, 'sha256')])
}

describe('잠금', () => {
  it('구버전 encryption.dat을 해제하고, 새로 만든 파일도 구버전 방식으로 확인된다', async () => {
    const encryption = join(tempDir(), 'encryption.dat')
    writeFileSync(encryption, legacyFile('비밀번호 1234!'))
    const seen: unknown[] = []
    const l = new LockService({ encryption }, (s) => seen.push(s))
    expect(l.isLocked()).toBe(true)
    expect(await l.unlock('틀림')).toBe(false)
    expect(l.state()).toEqual({ enabled: true, unlocked: false })
    // macOS에서 자모가 분리된 채 입력되어도 같은 비밀번호다
    expect(await l.unlock('비밀번호 1234!'.normalize('NFD'))).toBe(true)
    expect(seen).toEqual([{ enabled: true, unlocked: true }])
    expect(await l.change('틀림', '새 비밀번호')).toBe(false)
    expect(await l.change('비밀번호 1234!', '새 비밀번호')).toBe(true)
    const b = readFileSync(encryption)
    expect(b).toHaveLength(48)
    expect(pbkdf2Sync(Buffer.from('새 비밀번호', 'utf8'), b.subarray(0, 16), 100_000, 32, 'sha256')).toEqual(b.subarray(16))
    l.lockNow()
    expect(l.isLocked()).toBe(true)
    expect(await l.disable('새 비밀번호')).toBe(true)
    expect(existsSync(encryption)).toBe(false)
    expect(l.state()).toEqual({ enabled: false, unlocked: true })
    l.lockNow()
    expect(l.isLocked()).toBe(false)
  })

  it('RFC 표준 벡터와 같은 PBKDF2 결과를 낸다', async () => {
    const { hashPassword } = await import('../../../src/main/services/lock')
    expect(await hashPassword('password', Buffer.from('salt'))).toEqual(pbkdf2Sync('password', 'salt', 100_000, 32, 'sha256'))
  })

  it('여러 번 틀리면 기다리게 하고, 동시에 보내도 피할 수 없다', async () => {
    const encryption = join(tempDir(), 'encryption.dat')
    writeFileSync(encryption, legacyFile('정답입니다'))
    let now = 0
    const l = new LockService({ encryption }, () => {}, () => now)
    const r = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => l.unlock(`틀림${i}`)))
    expect(r.map((x) => x.status)).toEqual([...Array(5).fill('fulfilled'), ...Array(3).fill('rejected')])
    await expect(l.unlock('정답입니다')).rejects.toThrow('5초 뒤')
    now = 5001
    expect(await l.unlock('틀림')).toBe(false)
    await expect(l.unlock('정답입니다')).rejects.toThrow('10초 뒤')
    now += 10_001
    expect(await l.unlock('정답입니다')).toBe(true)
  })

  it('짧은 비밀번호, 중복 설정, 손상된 파일을 알린다', async () => {
    const encryption = join(tempDir(), 'encryption.dat')
    const l = new LockService({ encryption }, () => {})
    await expect(l.enable('123')).rejects.toThrow('4자 이상')
    await l.enable('1234')
    expect(l.isLocked()).toBe(false)
    await expect(l.enable('5678')).rejects.toThrow('이미')
    writeFileSync(encryption, 'broken')
    l.lockNow()
    await expect(l.unlock('1234')).rejects.toThrow('손상')
  })
})

describe('첨부 열기', () => {
  it('첨부 폴더 안의 파일만 찾는다', async () => {
    const c = await openCore()
    const { a } = fill(c)
    const at = c.attachments.list(a)[0]!
    expect(attachmentFile(c, at.id)).toContain('그림 1.png')
    expect(attachmentFile(c, at.ref)).toBe(attachmentFile(c, at.id))
    expect(attachmentFile(c, '/etc/passwd')).toBeNull()
    expect(attachmentFile(c, '../../snotion.db')).toBeNull()
    expect(attachmentFile(c, `attachments/${a}/../../snotion.db`)).toBeNull()
    symlinkSync(c.paths.db, join(c.paths.attachments, a, 'link.png'))
    expect(attachmentFile(c, `${a}/link.png`)).toBeNull()
    expect(attachmentFile(c, a)).toBeNull()
  })
  it('실행될 수 있는 파일은 직접 열지 않는다', () => {
    const dir = tempDir()
    const make = (n: string, mode = 0o644): string => {
      const p = join(dir, n)
      writeFileSync(p, PNG)
      chmodSync(p, mode)
      return p
    }
    for (const n of ['a.png', '보고서.pdf', 'b.xlsx']) expect(canOpen(make(n)), n).toBe(true)
    for (const n of ['a.exe', 'A.EXE', 'b.lnk', 'c.command', 'd.sh', 'e.xlsm', 'noext', 'f.exe.']) expect(canOpen(make(n)), n).toBe(false)
    expect(canOpen(make('run.png', 0o755))).toBe(false)
    expect(statSync(join(dir, 'a.png')).mode & 0o111).toBe(0)
  })
})

describe('통계', () => {
  it('날짜별·프로젝트별 집계와 연속 기록', async () => {
    const c = await openCore()
    const p = c.projects.create({ name: '과제', color: '#123456' })
    const add = (d: string, o = {}): string => c.entries.create({ title: d, content: '하나 둘 셋', entryDate: d, ...o }).id
    for (const d of ['2026-04-06', '2026-04-07', '2026-04-08']) add(d, { projectId: p.id, tags: ['업무'] })
    const loose = add('2026-04-08')
    for (const [size, name] of [[70, 'voice_20260408_090000_1b9d6bcd.m4a'], [30, '표.xlsx']] as const) await c.attachments.addBytes(loose, new Uint8Array(size), name, '')
    for (const d of ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04']) add(d)
    add('2026-12-31')
    c.entries.remove([add('2026-04-05')])
    const s = overview(c.db, new Date(2026, 3, 9, 8))
    expect(s).toMatchObject({ totalEntries: 9, totalWords: 27, totalProjects: 1, totalTags: 1, currentStreak: 3, longestStreak: 4, totalAttachments: 2, attachmentBytes: 100, voiceBytes: 70 })
    expect(s.daily).toHaveLength(371)
    expect(s.daily.at(-1)).toEqual({ date: '2026-04-09', entries: 0, words: 0 })
    expect(s.daily.at(-2)).toEqual({ date: '2026-04-08', entries: 2, words: 6 })
    expect(s.byProject).toEqual([{ projectId: null, name: '미분류', color: '#94A3B8', entries: 6, words: 18 }, { projectId: p.id, name: '과제', color: '#123456', entries: 3, words: 9 }])
    expect(s.byTag).toMatchObject([{ name: '업무', entries: 3 }])
    expect(s.byWeekday.reduce((a, b) => a + b)).toBe(9)
    expect(s.byWeekday[3]).toBe(3) // 수요일: 4/8 두 건, 3/4 한 건
    expect(s.byMonth).toHaveLength(12)
    expect(s.byMonth.slice(-2)).toEqual([{ month: '2026-03', entries: 4, words: 12 }, { month: '2026-04', entries: 4, words: 12 }])
    expect(streaks([], '2026-04-09')).toEqual({ currentStreak: 0, longestStreak: 0 })
  })

  it('주간·월간 보고서의 통계가 구버전과 같다', async () => {
    const c = await openCore()
    const p = c.projects.create({ name: 'A|B' })
    c.entries.create({ title: '회의', content: '하나 둘\n- [ ] 남은 일 >2026-04-10\n- [x] 끝난 일 >2026-04-09', entryDate: '2026-04-08', projectId: p.id })
    c.entries.create({ title: '', content: '셋', entryDate: '2026-04-12' })
    c.entries.create({ title: '다음 주', content: '', entryDate: '2026-04-13' })
    const w = report(c.db, 'weekly', '2026-04-12')
    expect(w).toMatch(/^# 주간 보고서 -- 2026-04-06 ~ 2026-04-12\n/)
    expect(w).toContain('## 통계\n- 총 기록 수: **2**개\n')
    expect(w).toContain('- 가장 활발한 날: **수요일** (1개)')
    expect(w).toContain('| A\\|B | 1 |')
    expect(w).toContain('완료 **1**건 / 남음 **1**건')
    expect(w).not.toContain('다음 주')
    const m = report(c.db, 'monthly', '2026-04-30')
    expect(m).toContain('# 월간 보고서 -- 2026년 4월')
    expect(m).toContain('- 활동 일수: **3**일 / 30일')
    expect(m).toContain('| 5주차 (29~30일) | 0 | 0 |')
    expect(m).toContain('- 이번 달 기한인 할 일: 완료 **1**건 / 남음 **1**건\n- 남음: 남은 일 (기한 4월 10일(금))')
    expect(m).toContain('- **4월 12일(일)**: 셋')
    // 보고서를 기록으로 저장해도 할 일이 새로 생기지 않는다
    c.entries.create({ title: '보고서', content: w, entryDate: '2026-04-12' })
    expect(c.tasks.list({ includeDone: true })).toHaveLength(2)
    expect(() => report(c.db, 'weekly', '어제')).toThrow()
  })

  it('조사와 어미를 떼고 단어를 센다', () => {
    const text = `프로젝트를 시작했다. 프로젝트의 일정은 프로젝트에서 관리한다. 일정을 확인하고 일정이 밀리면 회의에서 논의한다.
      회의는 주간 회의로 한다. 회의 결과를 관리하는 문서, 결과가 중요하다. 개발자가 개발자와 만났다. OLED 패널과 oled 패널을 OLED패널이라고
      전문가 전문가 고속도로 고속도로 어린이 어린이 그리고 그리고 그리고
      \`\`\`js\nconst 프로젝트 = 1\nconst 코드단어 = 코드단어\n\`\`\`
      https://example.com/프로젝트/프로젝트 ![그림그림](a/그림그림.png)`
    const m = new Map(wordFrequency([text]).map((w) => [w.word, w.count]))
    expect(Object.fromEntries(m)).toMatchObject({ 프로젝트: 3, 일정: 3, 회의: 4, 관리: 2, 결과: 2, 개발자: 2, OLED: 3, 패널: 3, 전문가: 2, 고속도로: 2, 어린이: 2 })
    for (const w of ['그리고', '코드단어', '그림그림', 'https', '한다']) expect(m.has(w), w).toBe(false)
  })

  it('링크, 드문 태그, 제목 단어로 관련 기록을 찾는다', async () => {
    const c = await openCore()
    const p = c.projects.create({ name: 'P' })
    const mk = (title: string, o: object = {}): string => c.entries.create({ title, content: '', entryDate: '2026-04-01', ...o }).id
    const me = mk('패널 휘도 분석', { content: '[[설계 문서]]', projectId: p.id, tags: ['휘도', '업무'] })
    const linked = mk('설계 문서')
    const back = mk('인용', { content: '[[패널 휘도 분석]]' })
    const tag = mk('측정 결과', { tags: ['휘도'] })
    const title = mk('휘도를 높이는 방법')
    const onlyProject = mk('무관한 글', { projectId: p.id })
    for (let i = 0; i < 30; i++) mk(`일지 ${i}`, { tags: ['업무'] })
    const r = related(c, me, 5)
    expect(r.slice(0, 2).map((x) => x.entryId).sort()).toEqual([linked, back].sort())
    expect(r.map((x) => x.entryId)).toEqual(expect.arrayContaining([tag, title]))
    expect(r.some((x) => x.entryId === onlyProject)).toBe(false)
    expect(r.every((x) => x.score > 0 && x.score <= 1)).toBe(true)
    expect(related(c, 'none')).toEqual([])
  })
})
