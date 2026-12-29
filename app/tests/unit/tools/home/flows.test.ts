import { describe, expect, it } from 'vitest'
import { BESIDE, FLOWS, inOrder, madeOf } from '../../../../src/renderer/src/features/tools/home/flows'
import { TOOLS } from '../../../../src/shared/tools/registry'

describe('두 흐름', () => {
  it('등록한 도구는 모두 한 자리에만 있다. 새 도구를 더하면 여기에도 자리를 정한다', () => {
    const spots = [...FLOWS.flatMap((f) => [f.make.id, f.edit.id]), ...BESIDE.map((x) => x.id)]
    expect([...spots].sort()).toEqual(TOOLS.map((t) => t.id).sort())
  })
  it('기록에 딸린 도구의 카드가 부르는 명령이 그 도구에 있다', () => {
    for (const x of BESIDE) expect(TOOLS.find((t) => t.id === x.id)!.commands.map((c) => c.id)).toContain(x.start)
  })
  it('찍고 고치는 차례로 세운다', () => {
    expect(inOrder([...TOOLS].reverse()).map((t) => t.id)).toEqual(['capture', 'paint', 'record', 'video', 'voice', 'steps', 'clips'])
    expect(inOrder(TOOLS.filter((t) => t.id !== 'record')).map((t) => t.id)).toEqual(['capture', 'paint', 'video', 'voice', 'steps', 'clips'])
    expect([madeOf('capture'), madeOf('later')]).toEqual(['캡처', '작업'])
  })
})
