/** 파일 하나는 1000줄을 넘기지 않는다(app/CLAUDE.md 4절). 넘으면 하는 일에 따라 나눈다 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'

const MAX = 1000
/** 만들어진 파일 */
const GENERATED = ['src/renderer/public/']

const root = resolve(import.meta.dirname, '../..')
const long = ['src', 'tests'].flatMap((dir) =>
  (readdirSync(join(root, dir), { recursive: true }) as string[])
    .map((f) => `${dir}/${f.replaceAll('\\', '/')}`)
    .filter((f) => /\.(ts|tsx|css|html|sql|cjs|mjs|js)$/.test(f) && !GENERATED.some((g) => f.startsWith(g)))
    .map((f) => ({ f, lines: readFileSync(join(root, f), 'utf8').split('\n').length - 1 }))
    .filter((x) => x.lines > MAX))

it(`${MAX}줄을 넘는 파일이 없다`, () => expect(long).toEqual([]))
