/**
 * 동영상 프로젝트를 백업에 넣고 되살린다. 프로젝트에는 원본 영상의 자리만 적혀 있고, 원본은 커서 넣지 않는다.
 * 되살릴 때 지금 있는 프로젝트는 고치지 않는다. 내용이 다르면 이름을 바꿔 따로 더하므로 잃는 것이 없고, 편집하는 중이어도 부딪히지 않는다.
 */
import { listed, tr } from '../../../shared/i18n'
import { mkdirSync } from 'node:fs'
import { mkdir, open, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PROJECT_COPY, PROJECT_FILE, PROJECT_ID, PROJECTS } from '../../tools/common/media-uses'
import { stableId } from './files'
import type { ZipSource } from './zip'

/** 데이터 폴더 안의 자리. 백업에도 같은 자리로 들어간다 */
const AT = ['media', PROJECTS]
/** 백업 안에서 동영상 프로젝트인 것 */
export const isVideo = (path: string): boolean => path.startsWith(`data/${AT.join('/')}/`) && path.endsWith(`/${PROJECT_FILE}`)
export const videosDir = (dataDir: string): string => join(dataDir, ...AT)

/** 이름 뒤에 붙이는 말. 이름은 견주지 않으므로 지금 언어로 적는다 */
const mark = (): string => ` (${tr('가져옴')})`
/** 프로젝트 이름의 한도. shared/tools/video-project.ts와 같다 */
const LONGEST = 200
/** 백신이 잠깐 쥐고 있으면 조금 뒤에 다시 읽는다 (ms) */
const HELD = [100, 300, 600]

const codeOf = (e: unknown): string | undefined => (e as NodeJS.ErrnoException).code
async function patient(path: string): Promise<string> {
  for (const ms of HELD) {
    try {
      return await readFile(path, 'utf8')
    } catch (e) {
      if (codeOf(e) === 'ENOENT') throw e
      await new Promise((r) => setTimeout(r, ms))
    }
  }
  return readFile(path, 'utf8')
}
const sorted = (x: unknown): unknown => (Array.isArray(x) ? x.map(sorted)
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : x)
interface Film {
  /** 파일에 적힌 것. 원본의 자리가 들어 있다 */
  whole: { project: string }
  /** 편집한 내용 */
  inner: { name: string }
  /** 견줄 것. 같은 내용이라도 저장할 때마다 칸의 차례가 다를 수 있어 차례를 맞춘다 */
  content: string
}
/** 모양을 다 확인하지 않는다. 더 새로운 앱이 만든 것도 지켜야 한다. 상했으면 null */
function filmOf(text: string): Film | null {
  try {
    const whole = JSON.parse(text) as { project: string; places: unknown }
    const inner = JSON.parse(whole.project) as { name: unknown } | null
    if (typeof whole.places !== 'object' || !whole.places || typeof inner?.name !== 'string') return null
    return { whole, inner: inner as Film['inner'], content: JSON.stringify(sorted(inner)) }
  } catch {
    return null
  }
}
/** 없는 폴더는 빈 것으로 본다. 다른 까닭으로 읽지 못하면 던진다 */
const namesIn = (dir: string): Promise<string[]> => readdir(dir).catch((e: unknown) => {
  if (['ENOENT', 'ENOTDIR'].includes(codeOf(e) ?? '')) return []
  throw e
})
/** 상했으면 앱이 남겨 둔 벌 가운데 가장 새것. 성한 것이 없으면 상한 그대로. 프로젝트가 아니면 null */
async function read(dir: string): Promise<string | null> {
  const names = await namesIn(dir)
  const at = (n: string): number => Number(PROJECT_COPY.exec(n)![1])
  const copies = names.filter((n) => PROJECT_COPY.test(n)).sort((a, b) => at(b) - at(a))
  let first: string | null = null
  // 읽지 못한 것은 상한 것이 아니다. 남겨 둔 벌로 바꿔 넣으면 새로 고친 것이 빠진 줄 모른다
  if (names.includes(PROJECT_FILE)) {
    first = await patient(join(dir, PROJECT_FILE))
    if (filmOf(first)) return first
  }
  for (const n of copies) {
    const text = await patient(join(dir, n)).catch(() => null)
    if (text !== null && filmOf(text)) return text
  }
  return first
}
/** 프로젝트를 하나씩 읽는다. 하나를 읽지 못해도 나머지는 읽는다 */
async function* each(root: string): AsyncGenerator<{ id: string; text: string } | { id: string; error: unknown }> {
  for (const id of (await namesIn(root)).filter((n) => PROJECT_ID.test(n)).sort()) {
    try {
      const text = await read(join(root, id))
      if (text !== null) yield { id, text }
    } catch (error) {
      yield { id, error }
    }
  }
}

/**
 * 백업에 넣을 것. 읽는 사이에 편집기가 바꿔치므로 work에 한 벌씩 옮겨 두고 그것을 넣는다.
 * missed: 읽지 못해 넣지 못한 수. 동영상 때문에 기록의 백업까지 못 하면 안 되므로 던지지 않고 알린다
 */
export async function gatherVideos(dataDir: string, work: string): Promise<{ items: ZipSource[]; missed: number }> {
  const items: ZipSource[] = []
  let missed = 0
  const to = join(work, PROJECTS)
  try {
    for await (const x of each(videosDir(dataDir))) {
      if ('error' in x) {
        missed++
        continue
      }
      mkdirSync(to, { recursive: true })
      const file = join(to, `${x.id}.json`)
      await writeFile(file, x.text)
      items.push({ name: `data/${AT.join('/')}/${x.id}/${PROJECT_FILE}`, file })
    }
  } catch (e) {
    // 자리가 모자란 것은 백업 전체의 문제다
    if (['ENOSPC', 'EDQUOT'].includes(codeOf(e) ?? '')) throw e
    missed++
  }
  return { items, missed }
}

export interface AddedVideos {
  /** 없던 것을 더한 수 */
  added: number
  /** 지금 있는 것과 내용이 달라 따로 더한 것의 이름 */
  beside: string[]
  failed: number
}
/** 윈도우의 백신이 방금 쓴 파일을 잠깐 쥐고 있을 때가 있다 */
async function named(from: string, to: string): Promise<void> {
  for (const ms of HELD) {
    try {
      return await rename(from, to)
    } catch (e) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(codeOf(e) ?? '')) throw e
      await new Promise((r) => setTimeout(r, ms))
    }
  }
  return rename(from, to)
}
/** 도중에 꺼져도 덜 쓴 것이 프로젝트로 보이지 않게, 다 쓴 뒤에 이름을 준다 */
async function put(dir: string, text: string): Promise<void> {
  await mkdir(dir, { recursive: true })
  const part = join(dir, `.${PROJECT_FILE}.adding`)
  try {
    const f = await open(part, 'w')
    await f.writeFile(text).then(() => f.sync()).finally(() => f.close())
    await named(part, join(dir, PROJECT_FILE))
  } catch (e) {
    await rm(part, { force: true }).catch(() => {})
    throw e
  }
}
/** from: 프로젝트마다 폴더 하나가 있는 곳. 여러 번 해도 결과가 같다. 기록은 이미 되살린 뒤이므로 던지지 않는다 */
export async function addVideos(from: string, dataDir: string): Promise<AddedVideos> {
  const out: AddedVideos = { added: 0, beside: [], failed: 0 }
  await addAll(from, videosDir(dataDir), out).catch((e: unknown) => {
    console.error('동영상 프로젝트를 살피지 못했습니다', e)
    out.failed++
  })
  return out
}
async function addAll(from: string, root: string, out: AddedVideos): Promise<void> {
  for await (const x of each(from)) {
    try {
      if ('error' in x) throw x.error
      const now = await read(join(root, x.id))
      if (now === null) {
        await put(join(root, x.id), x.text)
        out.added++
        continue
      }
      const [mine, theirs] = [filmOf(now), filmOf(x.text)]
      // 원본의 자리만 다른 것은 같은 것이다. 상한 것은 지금 있는 것 옆에 둘 까닭이 없다
      if (!theirs || mine?.content === theirs.content) continue
      const id = stableId('video', x.id, theirs.content)
      // 앞서 더하다가 꺼졌으면 폴더만 남아 있다. 프로젝트가 있을 때만 건너뛴다
      if ((await read(join(root, id))) !== null) continue
      const name = theirs.inner.name.slice(0, LONGEST - mark().length) + mark()
      await put(join(root, id), JSON.stringify({ ...theirs.whole, project: JSON.stringify({ ...theirs.inner, name }) }))
      out.beside.push(theirs.inner.name)
    } catch (e) {
      console.error('동영상 프로젝트를 되살리지 못했습니다', e)
      out.failed++
    }
  }
}
/** 사용자에게 알릴 것 */
export function videoNotes({ added, beside, failed }: AddedVideos): string[] {
  const names = listed(beside.slice(0, 5).map((n) => tr("'{name}'", { name: n || tr('이름 없음') })))
  return [
    ...(added ? [tr('동영상 프로젝트 {added}개를 더했습니다.', { added })] : []),
    ...(beside.length ? [tr("동영상 프로젝트 {n}개는 지금 있는 것과 내용이 달라, 이름 뒤에 '{mark}'을 붙여 따로 더했습니다: {names}", {
      n: beside.length, mark: mark().trim(), names: beside.length > 5 ? tr('{names} 외 {n}개', { names, n: beside.length - 5 }) : names
    })] : []),
    ...(added || beside.length ? [tr("원본 영상은 함께 오지 않습니다. 원본을 찾지 못하면 '동영상 편집'에서 그 프로젝트를 열고 '다시 잇기'를 누르세요.")] : []),
    ...(failed ? [tr('동영상 프로젝트 {failed}개는 읽거나 쓰지 못해 더하지 못했습니다.', { failed })] : [])
  ]
}
