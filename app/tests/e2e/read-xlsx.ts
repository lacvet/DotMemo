/** 저장한 Excel 파일의 첫 시트를 되읽는다 */
import { ZipReader } from '../../src/main/services/data/zip'

/** 칸 주소 → 들어 있는 글이나 값. 파일이 아직 없으면 빈 것 */
export async function cellsOf(file: string): Promise<Record<string, string>> {
  const zip = await ZipReader.open(file).catch(() => null)
  if (!zip) return {}
  const sheet = (await zip.read(zip.entries.find((e) => e.name === 'xl/worksheets/sheet1.xml')!)).toString('utf8')
  zip.close()
  return Object.fromEntries([...sheet.matchAll(/<c r="([A-Z]+\d+)"[^>]*>(?:<is><t[^>]*>([^<]*)<\/t><\/is>|<v>([^<]*)<\/v>)<\/c>/g)].map((m) => [m[1]!, m[2] ?? m[3]!]))
}
