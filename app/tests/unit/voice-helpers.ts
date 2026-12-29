/** 녹음과 줄의 시각을 만들어 두는 시험 도구 */
import { expect } from 'vitest'
import type { Core } from '../../src/main/core'
import { digest, linesOf } from '../../src/shared/voice-lines'

export const BODY = '# 주간 회의\n\n- 가격 협상은 다음 주\n- 일정 확인\n- 확인\n- 담당자 정하기\n- 확인\n'
/** 녹음 하나와, 줄마다 1초씩의 시각 */
export function voiced(c: Core, content = BODY, lines = [2, 3, 5], name = 'voice_1.m4a', startedAt = 1000): { entry: string; voice: string } {
  const entry = c.entries.create({ title: '회의', content, entryDate: '2026-12-01' }).id
  return { entry, voice: record(c, entry, lines, name, startedAt) }
}
export function record(c: Core, entry: string, lines: number[], name: string, startedAt: number): string {
  const voice = `${entry}-${name}`
  c.voices.start({ id: voice, entryId: entry, fileName: name, startedAt })
  const content = c.entries.require(entry).content
  expect(c.voices.place(entry, digest(content), [], lines.map((line) => ({ voice, at: (line + 1) * 1000, kind: 'line', line })))).toBe(true)
  c.voices.done(voice, name, 60_000)
  c.voices.attach(voice, c.attachments.addBytes(entry, Buffer.from(`소리 ${name}`), name, 'audio/mp4').id, name)
  return voice
}
export const linesAt = (c: Core, entry: string): (number | null)[] => c.voices.marks(entry).map((m) => m.line)
/** 시각이 붙은 줄의 글 */
export const textAt = (c: Core, entry: string): (string | null)[] => c.voices.marks(entry).map((m) => (m.line === null ? null : linesOf(c.entries.require(entry).content)[m.line]!))
export const save = (c: Core, entry: string, next: string): void => { expect(c.saveContent(entry, c.entries.require(entry).content, next).state).toBe('saved') }
