/** 이미지 머리글만 읽어 픽셀 크기를 구한다. 모르는 형식이면 null */
export function imageSize(b: Buffer): { width: number; height: number } | null {
  if (b.length < 26) return null
  const ok = (width: number, height: number): { width: number; height: number } | null => (width > 0 && height > 0 ? { width, height } : null)
  if (b.readUInt32BE(0) === 0x89504e47) return ok(b.readUInt32BE(16), b.readUInt32BE(20))
  if (b.toString('latin1', 0, 3) === 'GIF') return ok(b.readUInt16LE(6), b.readUInt16LE(8))
  if (b.toString('latin1', 0, 2) === 'BM') return ok(b.readInt32LE(18), Math.abs(b.readInt32LE(22)))
  if (b.readUInt16BE(0) !== 0xffd8) return null
  // JPEG: 크기는 SOF 구간에 있다. Word는 EXIF 방향을 따르지 않으므로 돌려진 사진은 null을 돌려 바로 세운 뒤 쓰게 한다.
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) return null
    const marker = b[i + 1]!
    if (marker === 0xff) {
      i++
      continue
    }
    const len = b.readUInt16BE(i + 2)
    if (marker === 0xe1 && b.toString('latin1', i + 4, i + 8) === 'Exif') {
      if (orientation(b.subarray(i + 10, i + 2 + len)) > 1) return null
    }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return ok(b.readUInt16BE(i + 7), b.readUInt16BE(i + 5))
    }
    i += 2 + len
  }
  return null
}
function orientation(t: Buffer): number {
  try {
    const le = t.toString('latin1', 0, 2) === 'II'
    const u16 = (i: number): number => (le ? t.readUInt16LE(i) : t.readUInt16BE(i))
    const ifd = le ? t.readUInt32LE(4) : t.readUInt32BE(4)
    for (let i = 0; i < u16(ifd); i++) if (u16(ifd + 2 + i * 12) === 0x0112) return u16(ifd + 10 + i * 12)
  } catch {
    /* 잘린 EXIF */
  }
  return 1
}
