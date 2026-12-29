/** 기록 안의 그림에 주석을 달아 다시 저장한다. 가린 그림은 같은 자리에 덮어써서, 원래 그림이 첨부와 휴지통에 남지 않게 한다 */
import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { setImmediate as breathe } from 'node:timers/promises'
import type { ImageForEdit, SameImage } from '../../shared/types'
import type { Core } from '../core'
import { onFile } from '../locked'
import { attachmentFile } from './open-file'
import { tr } from '../../shared/i18n'
import { unmarked } from '../../shared/file-marks'

/** 확장자마다 파일이 시작하는 값. 다른 형식으로 덮어써서 열리지 않는 일을 막는다 */
const HEAD: Record<string, string> = { '.png': '89504e47', '.jpg': 'ffd8ff', '.jpeg': 'ffd8ff', '.webp': '52494646' }
/** 읽은 뒤에 파일이 바뀌었는지 보는 값 */
const stampAt = (file: string): string => {
  const s = statSync(file)
  return `${s.size}:${s.mtimeMs}`
}
/** real: 읽고 쓸 실제 파일. file: 앱이 아는 경로. 데이터 폴더가 링크이면 둘이 다르고, 다른 기록이 쓰는지는 앱이 아는 경로로 견준다 */
function fileOf(core: Core, ref: string, entryId: string): { real: string; file: string } {
  const real = attachmentFile(core, ref, entryId)
  const file = core.attachments.resolvePath(core.attachments.get(ref)?.filePath ?? ref, entryId)
  if (!real || !file) throw new Error(tr('그림 파일을 찾지 못했습니다.'))
  return { real, file }
}

/** 고쳐서 새로 넣은 그림(그림_주석.png, 그림_편집_1.png)이 처음 나온 그림의 이름 */
export const rootOf = (name: string): string => name.normalize('NFC').replace(/^(.*?)(\.[^.]+)?$/s, (_, stem: string, ext = '') => (ext ? unmarked(stem) : stem) + ext).toLowerCase()
const bare = (name: string): string => name.replace(/\.[^.]+$/, '')
/** 하나가 다른 하나를 고쳐 만든 것인지. 비치는 곳이 있는 JPEG는 고치면 PNG가 되므로, 고친 이름이면 확장자가 달라도 같은 그림으로 본다 */
export function isKin(a: string, b: string): boolean {
  const [x, y] = [rootOf(a), rootOf(b)]
  return x === y || (bare(x) === bare(y) && [a, b].some((n) => rootOf(n) !== n.normalize('NFC').toLowerCase()))
}

const PICTURE = /\.(?:png|jpe?g|webp)$/i
const CHUNK = 200

/** 같은 그림이 남아 있는 다른 파일. 내용이 같거나, 이 파일을 쓰는 기록에서 이 그림에 주석을 달아 만든 것이다 */
async function sameImages(core: Core, file: string, entryId: string, bytes: Uint8Array): Promise<SameImage[]> {
  const { attachments, db, entries, paths } = core
  const rows = db.all<{ entry_id: string; file_name: string; file_path: string }>('SELECT entry_id, file_name, file_path FROM attachments')
  const found: { path: string; name: string; entry: string }[] = []
  // 복제한 기록의 그림은 원래 기록의 파일을 함께 쓴다. 가리지 않은 그림은 그쪽에 있다
  const near = new Set([entryId, attachments.toRef(file).split('/')[0]!])
  for (const [i, r] of rows.entries()) {
    if (i % CHUNK === CHUNK - 1) await breathe()
    if (!PICTURE.test(r.file_name)) continue
    const path = attachments.resolvePath(r.file_path, r.entry_id)
    if (path === file) near.add(r.entry_id)
    else if (path) found.push({ path, name: r.file_name, entry: r.entry_id })
  }
  const own = basename(file)
  // DB에 적힌 크기는 고쳐 저장한 뒤 맞지 않을 수 있어 파일을 본다
  const isCopy = async (path: string, name: string, entry: string): Promise<boolean> =>
    (near.has(entry) && isKin(name, own)) || ((await stat(path)).size === bytes.byteLength && (await readFile(path)).equals(bytes))
  const all = [
    ...found.map((x) => ({ ...x, title: () => entries.get(x.entry)?.title ?? '', trashed: false })),
    ...attachments.trash().map((t) => ({
      path: join(paths.attachmentTrash, ...t.stored.split('/')), name: t.fileName, entry: t.entryId, title: () => t.entryTitle, trashed: true
    }))
  ]
  const out = new Map<string, SameImage>()
  for (const { path, name, entry, title, trashed } of all) {
    // 보는 사이에 지워졌거나 읽을 수 없는 파일은 세지 않는다
    if (await isCopy(path, name, entry).catch(() => false)) out.set(path, { fileName: name, entryTitle: title(), trashed })
  }
  return [...out.values()]
}

/** 여러 장이 이어지는 PNG와 WebP. 주석을 달면 첫 장만 남는다 */
export function isMoving(bytes: Uint8Array): boolean {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (b.toString('latin1', 0, 4) === 'RIFF') return b.toString('latin1', 12, 16) === 'VP8X' && (b[20]! & 2) !== 0
  if (b.toString('hex', 0, 4) !== HEAD['.png']) return false
  // acTL은 그림 자료(IDAT)보다 앞에 온다
  for (let at = 8; at + 8 <= b.length; at += 12 + b.readUInt32BE(at)) {
    const type = b.toString('latin1', at + 4, at + 8)
    if (type === 'acTL') return true
    if (type === 'IDAT') return false
  }
  return false
}

export async function readImage(core: Core, ref: string, entryId: string): Promise<ImageForEdit> {
  const { real, file } = fileOf(core, ref, entryId)
  const stamp = stampAt(real)
  const bytes = new Uint8Array(await onFile(real, () => readFile(real)))
  if (isMoving(bytes)) throw new Error(tr('움직이는 그림은 고칠 수 없습니다. 첫 장만 남기 때문입니다.'))
  const same = await sameImages(core, file, entryId, bytes)
  return { bytes, layers: core.attachments.layers.read(bytes), stamp, fileName: basename(file).normalize('NFC'), shared: core.attachments.fileShared(file, entryId), same }
}

/**
 * layers: 바꾼 그림을 다시 고치는 자료. before: 쓰기 바로 전에 첨부 폴더 안의 자리로 부른다. 지금 내용을 고친 것임을 맞추기에 알린다.
 * 예전 그림의 레이어 자료에는 가리기 전의 그림이 들어 있다. 그것까지 지운 뒤에 끝난다
 */
export async function replaceImage(
  core: Core, ref: string, entryId: string, bytes: Uint8Array, stamp: string, layers: Uint8Array | null = null, before: (ref: string) => void = () => {}
): Promise<void> {
  if (core.entries.require(entryId).isLocked) throw new Error(tr('편집을 막아 둔 기록입니다.'))
  const { real, file } = fileOf(core, ref, entryId)
  const head = HEAD[extname(real).toLowerCase()]
  if (!head || Buffer.from(bytes.subarray(0, 4)).toString('hex').slice(0, head.length) !== head) throw new Error(tr('이 형식의 그림은 바꿔 저장할 수 없습니다.'))
  // 그사이 다른 프로그램이나 다른 컴퓨터에서 온 파일로 바뀌었으면 덮어쓰지 않는다
  if (stampAt(real) !== stamp) throw new Error(tr('그사이 그림 파일이 바뀌었습니다. 닫고 다시 여세요.'))
  const old = core.attachments.layers.nameFor(readFileSync(real))
  // 쓰는 도중에 꺼져도 원래 그림이 깨지지 않게, 옆에 다 쓴 뒤 이름을 바꾼다
  const next = join(dirname(real), `.${randomUUID()}.tmp`)
  try {
    writeFileSync(next, bytes, { flush: true })
    if (layers) core.attachments.layers.keep(bytes, layers)
    before(core.attachments.toRef(file))
    onFile(real, () => renameSync(next, real))
  } catch (e) {
    rmSync(next, { force: true })
    throw e
  }
  if (!layers) core.attachments.layers.clear(bytes)
  core.attachments.touched(file, entryId)
  if (old) await core.attachments.forgetLayers(old).catch((e: unknown) => {
    throw new Error(tr('그림은 바꿨지만 다시 고치는 자료를 치우지 못했습니다. 앱을 다시 켜고 조금 기다리면 치웁니다.'), { cause: e })
  })
}
