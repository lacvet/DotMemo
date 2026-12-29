/**
 * 규칙을 고칠 때 본 표본이라 잰 값이 아니다. 뜻하지 않게 달라지는 것만 잡는다.
 * 처음 한 번 쟀을 때는 89/100, 24/100이었다. 고친 규칙은 검증 세션이 따로 만든 새 표본으로 잰다
 */
import { expect, it } from 'vitest'
import { looksSecret } from '../../../../src/shared/clips/secret'
import { passwords, WORK } from './samples'

it('규칙을 고칠 때 본 표본: 비밀번호 95/100, 업무의 글 13/100', () => {
  const caught = passwords().filter((p) => looksSecret(p.value))
  const groups = Object.fromEntries([...new Set(passwords().map((p) => p.group))].map((g) => [g, caught.filter((p) => p.group === g).length]))
  expect(groups).toEqual({ '만든 12~20자': 37, '낱말+숫자+기호': 30, '6-6-6': 15, '브라우저 15자': 13 })
  expect([passwords().length, WORK.length, WORK.filter(looksSecret).length]).toEqual([100, 100, 13])
})
