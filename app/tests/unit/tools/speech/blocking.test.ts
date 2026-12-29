/** 받아쓰기 엔진이 바깥에 닿는 길을 막는 것(계획 5절). 진짜 엔진을 모델 없이 연다 */
import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildSpeech } from '../../../../build/speech'
import { BANNED_MODULES, blockedImports, importTable, patchImports } from '../../../../src/main/speech/guard'

const run = promisify(execFile)
let dir: string
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-speech-'))
  await buildSpeech(dir, { harness: resolve('tests/unit/tools/speech/harness.ts') })
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
}, 120_000)
afterAll(() => rmSync(dir, { recursive: true, force: true }))
const harness = async <T>(mode: string): Promise<T> =>
  JSON.parse((await run(process.execPath, [join(dir, 'harness.js'), mode], { env: {}, timeout: 60_000 })).stdout.trim().split('\n').at(-1)!) as T

describe('wasm이 부르는 함수', () => {
  it('system()을 늘 실패하는 함수로 바꾸고 센다', () => {
    const table = new Map([['ob', '__emscripten_system'], ['a', '_exit']])
    const said: string[] = []
    const real = { ob: () => 0, a: () => 1 }
    const patched = patchImports({ a: real }, blockedImports(table), (what) => said.push(what))['a'] as typeof real
    expect(() => patched.ob()).toThrow('__emscripten_system')
    expect(patched.a()).toBe(1)
    expect(real.ob()).toBe(0)
    expect(said).toEqual(['__emscripten_system'])
  })
  it('바꿀 이름이 없으면 엔진을 열지 않는다', () => {
    expect(() => blockedImports(importTable('var wasmImports={a:_exit};'))).toThrow('__emscripten_system')
    expect(() => blockedImports(importTable(''))).toThrow('__emscripten_system')
  })
  it('새 판에 생긴 소켓 함수도 막는다', () => {
    const table = importTable('wasmImports={a:__emscripten_system,b:__syscall_connect,c:_exit}')
    expect(blockedImports(table).map(([, name]) => name)).toEqual(['__emscripten_system', '__syscall_connect'])
  })
})

describe('진짜 엔진을 모델 없이', () => {
  it('엔진을 읽은 스레드와 스레드 작업자에서 바깥 길이 모두 막힌다', async () => {
    const got = await harness<{ ready: boolean; through: string[]; workerThrough: string[]; blocked: string[] }>('probe')
    expect(got.ready).toBe(true)
    expect(got.through).toEqual([])
    expect(got.workerThrough).toEqual([])
    for (const where of ['', 'thread ']) {
      expect(got.blocked).toContain(`${where}engine fetch`)
      for (const name of BANNED_MODULES) expect(got.blocked).toContain(`${where}engine require ${name}`)
    }
  }, 60_000)
  it('모델이 아닌 파일은 열지 못했다고 답하고, 여는 동안 막을 것을 부르지 않는다', async () => {
    const got = await harness<{ reply: { type: string; reason: string }; blocked: string[] }>('open')
    expect(got.reply).toMatchObject({ type: 'failed', reason: 'engine' })
    expect(got.blocked).toEqual([])
  }, 60_000)
  it('받아쓰기 파일의 해시가 다르거나 없으면 엔진을 읽지 않고 model로 답한다', async () => {
    for (const mode of ['changed', 'missing']) {
      const got = await harness<{ reply: { type: string; reason: string }; blocked: string[] }>(mode)
      expect(got.reply).toMatchObject({ type: 'failed', reason: 'model' })
    }
  }, 60_000)
  it('2GB를 거절당하면 메모리가 모자란다고 답한다', async () => {
    const got = await harness<{ reply: { type: string; reason: string } }>('memory')
    expect(got.reply).toMatchObject({ type: 'failed', reason: 'memory' })
  }, 60_000)
})
