/** 시간표에서 키를 빠르게 이어 누를 때 어느 값에서 옮기는가 */
import { QueryObserver } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EntrySummary } from '../../../src/shared/types'
import { entry } from './helpers'

const updateMany = vi.fn<(ids: string[], patch: object) => Promise<void>>()
vi.stubGlobal('window', { snotion: { entries: { updateMany } }, setTimeout, clearTimeout })
vi.mock('../../../src/renderer/src/features/editor', () => ({ flushEditors: async () => {} }))
const { latestEntry, timeEntry } = await import('../../../src/renderer/src/features/views/actions')
const { queryClient, withTimes } = await import('../../../src/renderer/src/lib/queries')

const DAY = '2026-12-26'
const at = (startTime: string | null, endTime: string | null = null): EntrySummary => entry({ id: 'm', title: '설계 회의', entryDate: DAY, startTime, endTime })
const TODAY = ['entries', { from: DAY }]

describe('가장 나중 시간', () => {
  beforeEach(() => { queryClient.clear(); updateMany.mockReset() })

  it('저장하는 사이에 옛 목록이 도착해도, 이어서 누른 키는 바꾼 시간에서 옮긴다', async () => {
    let saved = (): void => {}
    updateMany.mockReturnValue(new Promise<void>((r) => { saved = r }))
    queryClient.setQueryData(TODAY, [at('14:00', '15:30')])
    const first = timeEntry(at('14:00', '15:30'), 14 * 60 + 30, 16 * 60)
    // 저장되기 전에 읽은 목록이 늦게 온다
    queryClient.setQueryData(TODAY, withTimes([at('14:00', '15:30')]))
    saved()
    await first
    expect(latestEntry(at('14:00', '15:30'))).toMatchObject({ entryDate: DAY, startTime: '14:30', endTime: '16:00' })
    // 저장이 끝난 다음에 읽은 목록은 그대로 쓴다
    expect(withTimes([at('09:00')])[0]).toMatchObject({ startTime: '09:00' })
  })

  it('저장하지 못하면 바꾼 시간을 붙들지 않는다', async () => {
    updateMany.mockRejectedValue(new Error('잠긴 기록입니다.'))
    queryClient.setQueryData(TODAY, [at('14:00')])
    await timeEntry(at('14:00'), 15 * 60)
    expect(withTimes([at('14:00')])[0]).toMatchObject({ startTime: '14:00' })
  })

  it('보고 있지 않은 옛 목록과 제목만 든 목록이 앞에 있어도 가장 나중에 읽은 시간을 준다', () => {
    queryClient.setQueryData(['entries', 'titles'], [{ id: 'm', title: '설계 회의' }], { updatedAt: 3000 })
    queryClient.setQueryData(['entries', {}], [at(null)], { updatedAt: 1000 })
    queryClient.setQueryData(TODAY, [at('10:00', '11:30')], { updatedAt: 2000 })
    expect(latestEntry(at('09:00'))).toMatchObject({ startTime: '10:00', endTime: '11:30' })
  })

  it('보고 있는 화면의 목록이 나중에 고쳐진 옛 목록보다 먼저다', () => {
    queryClient.setQueryData(['entries', {}], [at('08:00')], { updatedAt: 9000 })
    queryClient.setQueryData(TODAY, [at('10:00')], { updatedAt: 2000 })
    const stop = new QueryObserver(queryClient, { queryKey: TODAY, staleTime: Infinity }).subscribe(() => {})
    expect(latestEntry(at('09:00'))).toMatchObject({ startTime: '10:00' })
    stop()
    expect(latestEntry(entry({ id: '다른 것', startTime: '07:00' }))).toMatchObject({ startTime: '07:00' })
  })
})
