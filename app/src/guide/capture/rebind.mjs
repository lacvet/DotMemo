/** `pnpm guide:page`: 화면은 그대로 두고 재생기와 꾸미기만 다시 묶는다 */
import { resolve } from 'node:path'
import { runnerImport } from 'vite'

const { module } = await runnerImport(resolve(import.meta.dirname, 'page.ts'), { configFile: false, logLevel: 'warn' })
console.log((await module.writePage()).join('\n'))
