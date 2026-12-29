import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve, sep } from 'node:path'

/**
 * 데이터 폴더 규칙은 구버전과 같다.
 * 기본: <appData>/SNotion (Windows는 %AppData%\SNotion 그대로) + datapath.config의 CustomDataDir.
 */
export class DataPaths {
  readonly defaultDir: string
  dataDir: string
  /** 따로 고른 폴더가 지금 없으면 그 경로. 외장 디스크나 네트워크 폴더가 연결되지 않은 경우다 */
  missing: string | null = null
  private readonly configFile: string

  constructor(appDataDir: string, overrideDir?: string) {
    this.defaultDir = overrideDir ?? join(appDataDir, 'SNotion')
    mkdirSync(this.defaultDir, { recursive: true })
    this.configFile = join(this.defaultDir, 'datapath.config')
    this.dataDir = this.readCustom() ?? this.defaultDir
    mkdirSync(this.attachments, { recursive: true })
  }

  get db(): string { return join(this.dataDir, 'snotion.db') }
  get attachments(): string { return join(this.dataDir, 'attachments') }
  /** 하나씩 지운 첨부를 30일 동안 두는 곳. <기록 ID>/<지운 때>/<파일> */
  get attachmentTrash(): string { return join(this.dataDir, 'AttachmentTrash') }
  /** 그림에 단 주석을 다시 고치는 자료. 맞추기, 백업, 내보내기에 넣지 않는다 */
  get imageLayers(): string { return join(this.dataDir, 'ImageLayers') }
  /** 그림 편집의 이어 하기 파일. 가리기 전의 그림이 들어 있어 데이터 폴더를 옮겨도 따라가지 않는다 */
  get pictureDrafts(): string { return join(this.defaultDir, 'PictureDrafts') }
  /** 이 폴더를 모르는 예전 버전이 데이터 폴더를 옮기면서 함께 복사했을 수 있는 자리 */
  get strayDrafts(): string | null { return this.isCustom ? join(this.dataDir, 'PictureDrafts') : null }
  /** 끝내지 않은 절차 기록. 가리기 전의 그림이 들어 있어 데이터 폴더를 옮겨도 따라가지 않고, 백업과 맞추기에 넣지 않는다 */
  get stepDrafts(): string { return join(this.defaultDir, 'StepDrafts') }
  /** 첨부 파일에서 뽑은 글. 데이터 폴더를 따라가지 않고, 백업과 맞추기에 넣지 않는다. 지우면 다시 만든다 */
  get searchText(): string { return join(this.defaultDir, 'SearchText') }
  /** 이 폴더를 모르는 예전 버전이 데이터 폴더를 옮기면서 함께 복사했을 수 있는 자리 */
  get strayText(): string | null { return this.isCustom ? join(this.dataDir, 'SearchText') : null }
  /** 녹화와 영상. 크기 때문에 백업과 맞추기에 넣지 않는다 */
  get media(): string { return join(this.dataDir, 'media') }
  get snippets(): string { return join(this.dataDir, 'snippets.json') }
  get encryption(): string { return join(this.dataDir, 'encryption.dat') }
  get autoBackups(): string { return join(this.dataDir, 'AutoBackups') }
  get isCustom(): boolean { return this.dataDir !== this.defaultDir }

  private readCustom(): string | null {
    try {
      if (!existsSync(this.configFile)) return null
      const cfg = JSON.parse(readFileSync(this.configFile, 'utf8').replace(/^\uFEFF/, '')) as { CustomDataDir?: string }
      // 다른 운영체제의 경로는 이 컴퓨터에서 고른 것이 아니다
      if (!cfg.CustomDataDir || !isAbsolute(cfg.CustomDataDir)) return null
      if (existsSync(cfg.CustomDataDir)) return cfg.CustomDataDir
      this.missing = cfg.CustomDataDir
      return null
    } catch {
      return null
    }
  }
  /** 따로 고른 폴더가 연결되었는지 다시 본다 */
  refresh(): void {
    this.missing = null
    this.dataDir = this.readCustom() ?? this.defaultDir
  }
  writeCustom(dir: string): void {
    // 쓰다가 끊기면 고른 폴더를 잊고 기본 폴더의 옛 기록을 연다
    writeFileSync(`${this.configFile}.tmp`, JSON.stringify({ CustomDataDir: resolve(dir) }, null, 2), { flush: true })
    renameSync(`${this.configFile}.tmp`, this.configFile)
  }
  clearCustom(): void {
    rmSync(this.configFile, { force: true })
  }
}

/** child가 parent 안에 있는지 (경로 탈출 방지) */
export function isInside(parent: string, child: string): boolean {
  const p = resolve(parent) + sep
  return (resolve(child) + sep).startsWith(p)
}
