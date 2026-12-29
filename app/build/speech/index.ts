/**
 * 받아쓰기 엔진 프로세스의 파일을 out/main/speech/에 따로 만든다.
 * 앱 본체의 묶음과 섞으면 엔진 프로세스가 DB와 창의 코드까지 읽으므로 한 번 더 묶는다. 시험도 이 함수로 만든다.
 */
import { copyFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { build, type Plugin } from 'vite'

/** 저장소의 이름 → 설치본의 이름. 앱이 ESM(type: module)이라 CommonJS인 엔진의 js는 .cjs로 둔다. 내용은 고치지 않는다 */
export const ENGINE_FILES = { 'libwhisper.js': 'libwhisper.cjs', 'libwhisper.wasm': 'libwhisper.wasm' }

export async function buildSpeech(outDir: string, extra: Record<string, string> = {}): Promise<void> {
  await build({
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    build: {
      ssr: true,
      outDir,
      emptyOutDir: true,
      minify: false,
      rollupOptions: {
        input: { process: resolve('src/main/speech/process.ts'), boot: resolve('src/main/speech/boot.ts'), ...extra },
        output: { format: 'es', entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js' }
      }
    }
  })
  for (const [from, to] of Object.entries(ENGINE_FILES)) copyFileSync(resolve('build/speech', from), join(outDir, to))
}

/** 앱 본체를 다 쓴 뒤에 만든다. 본체가 out/main을 비우므로 먼저 만들면 지워진다 */
export const speechPlugin = (outDir: string): Plugin => ({ name: 'snotion-speech', apply: 'build', closeBundle: () => buildSpeech(resolve(outDir, 'speech')) })
