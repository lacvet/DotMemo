import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import { openFonts } from './build/fonts'
import { FILE, licensePlugin } from './build/licenses'
import { speechPlugin } from './build/speech'
import { textsPlugin } from './build/texts/index.ts'

// SNOTION_OUT: 여러 작업이 동시에 빌드할 때 서로 덮어쓰지 않도록 출력 폴더를 분리한다 (예: out/shell)
const out = process.env['SNOTION_OUT'] || 'out'
// 묶을 때 붙는 모듈 이름 주석에는 빌드한 컴퓨터의 전체 경로가 들어간다
const experimental = { attachDebugInfo: 'none' } as const
// 묶은 라이브러리의 이름과 라이선스 전문을 모은다. 앱의 '오픈소스 라이선스'가 읽는다
const license = { fileName: FILE }
// prosemirror-model은 읽힐 때 오류를 하나 만들어 V8인지 알아본다. 그러면 V8이 그 파일 전체를 다시 훑으므로(1.2MB에 17ms) 작은 파일로 떼어 둔다
const prosemirrorModel = { name: 'prosemirror-model', test: /node_modules\/(prosemirror-model|orderedmap)\//, includeDependenciesRecursively: false }

export default defineConfig({
  main: {
    plugins: [licensePlugin({ extra: true }), textsPlugin(['main']), speechPlugin(`${out}/main`)],
    build: { license, outDir: `${out}/main`, rollupOptions: { experimental, external: ['original-fs'], input: { index: resolve('src/main/index.ts') } } }
  },
  // sandbox: true인 preload는 ESM을 쓸 수 없다
  preload: { build: { outDir: `${out}/preload`, rollupOptions: { experimental, input: { index: resolve('src/preload/index.ts') }, output: { format: 'cjs', entryFileNames: '[name].cjs' } } } },
  renderer: {
    root: 'src/renderer',
    plugins: [react(), licensePlugin(), openFonts(), textsPlugin(['app', 'help', 'capture', 'clips', 'record', 'steps', 'paint', 'video', 'voice'])],
    build: {
      license, outDir: resolve(`${out}/renderer`), emptyOutDir: true, minify: true, chunkSizeWarningLimit: 4000,
      // tool.html은 도구의 창이다. 주 창의 코드를 읽지 않아 빨리 뜬다. ocr.html은 그림 속 글자를 읽는 숨은 창이다
      rollupOptions: {
        experimental, input: { index: resolve('src/renderer/index.html'), tool: resolve('src/renderer/tool.html'), ocr: resolve('src/renderer/ocr.html') },
        output: { codeSplitting: { groups: [prosemirrorModel] } }
      }
    }
  }
})
