/** 저장소의 엔진 파일이 배포된 것과 같은지. 설치본에서는 Electron이 asar의 해시를 확인하므로 켤 때 다시 재지 않는다 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { extraLicenses, licenseProblems } from '../../../../build/licenses'
import { importTable } from '../../../../src/main/speech/guard'

const bytes = (name: string): Buffer => readFileSync(`build/speech/${name}`)
const hash = (name: string): string => createHash('sha256').update(bytes(name)).digest('hex')
const glue = bytes('libwhisper.js').toString()
/** 엔진이 바깥에서 가져다 쓰는 함수의 이름. 판을 올려 하나라도 달라지면 막을 것이 생겼는지 본다 */
const NAMES = readFileSync(new URL('./imports.txt', import.meta.url), 'utf8').trim().split('\n')

describe('받아쓰기 엔진의 파일', () => {
  it('CrispASR v0.8.61의 WebAssembly 빌드 그대로다', () => {
    expect(hash('libwhisper.js')).toBe('140b603375385a10fc18120eac3ff5de05a4649520c24ba77449c38d96b50875')
    expect(hash('libwhisper.wasm')).toBe('1b32f44da8e9fcd316f06b0d71bfe4f60eca541e7c67b3e46d05bfa9d9d59ffb')
  })
  it('바깥에서 가져다 쓰는 함수는 146개이고 이름이 적어 둔 것과 같다', () => {
    expect(NAMES).toHaveLength(146)
    expect([...importTable(glue).values()].sort()).toEqual(NAMES)
    const real = WebAssembly.Module.imports(new WebAssembly.Module(new Uint8Array(bytes('libwhisper.wasm'))))
    expect(real.map((x) => `${x.module}.${x.name}`).sort()).toEqual([...importTable(glue).keys()].map((k) => `a.${k}`).sort())
  })
  it('js가 다른 것을 부르는 자리의 수가 같다', () => {
    expect(glue.match(/require\([^)]*\)/g)?.sort()).toEqual([
      'require("node:child_process")', 'require("node:crypto")', 'require("node:fs")', 'require("node:os")', 'require("node:util")',
      'require("node:worker_threads")', 'require("node:worker_threads")'
    ])
    expect(glue.match(/\bimport\s*\(/g)).toBeNull()
    expect(glue).not.toContain('getBuiltinModule')
  })
})

describe('엔진에 든 것의 고지문', () => {
  const list = extraLicenses().filter((x) => x.inside === '회의 녹음 받아쓰기')
  it('wasm에 든 것마다 전문이 있고 허락한 라이선스다', () => {
    expect(licenseProblems(list)).toEqual([])
    expect(list.map((x) => `${x.name} ${x.license}`)).toEqual([
      'CrispASR (libwhisper.js, libwhisper.wasm) MIT', 'ggml MIT', 'llamafile (sgemm) MIT', 'glint MIT', 'nlohmann/json MIT', 'RNNoise BSD-3-Clause',
      'libogg BSD-3-Clause', 'libopus BSD-3-Clause', 'opusfile BSD-3-Clause', 'OmniVoice prompt vocabularies Apache-2.0', 'OpenVoice, MeloTTS MIT',
      'Emscripten MIT', 'musl libc MIT', 'LLVM libc++, libc++abi, compiler-rt Apache-2.0'
    ])
    expect(list[0]!.version).toBe('0.8.61')
    for (const x of list) expect(x.text).toMatch(/Permission is hereby granted|Redistribution and use|Apache License/)
  })
  it('리눅스·ARM·CUDA 빌드나 모델에만 있는 것은 넣지 않는다', () => {
    const all = list.map((x) => `${x.name}\n${x.text}`).join('\n')
    for (const x of ['libgomp.so', 'OpenBLAS Project', 'KleidiAI', 'Duane Merrill', 'WeSpeaker ResNet34', 'Fraunhofer', 'espeak']) expect(all).not.toContain(x)
  })
})
