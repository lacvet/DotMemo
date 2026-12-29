import { defineConfig } from 'vitest/config'
import { PACKS, textsPlugin } from './build/texts/index.ts'
import type { Pack } from './build/texts/packs'

/** 앱 빌드의 '파일?asset'(설치본에 넣는 파일의 경로)을 시험에서는 원래 자리로 준다 */
const assets = {
  name: 'asset-path',
  enforce: 'pre' as const,
  async resolveId(this: { resolve(id: string, importer?: string): Promise<{ id: string } | null> }, id: string, importer?: string) {
    if (!id.endsWith('?asset')) return
    const found = await this.resolve(id.slice(0, -'?asset'.length), importer)
    // 경로를 그대로 두면 node_modules의 것은 Vite를 거치지 않고 읽는다
    return found && `\0asset-${Buffer.from(found.id).toString('hex')}`
  },
  load: (id: string) => (id.startsWith('\0asset-') ? `export default ${JSON.stringify(Buffer.from(id.slice('\0asset-'.length), 'hex').toString())}` : null)
}

export default defineConfig({
  plugins: [assets, textsPlugin(Object.keys(PACKS) as Pack[])],
  test: {
    // DOM이 필요한 테스트는 파일 맨 위에 `// @vitest-environment happy-dom`
    environment: 'node',
    // 백업 시험은 압축과 디스크를 쓴다. 다른 작업과 함께 돌면 기본값(5초)을 넘긴다
    testTimeout: 20_000,
    hookTimeout: 20_000,
    include: ['src/**/*.test.{ts,tsx}', 'tests/unit/**/*.test.ts'],
    server: { deps: { external: ['node:sqlite'] } }
  }
})
