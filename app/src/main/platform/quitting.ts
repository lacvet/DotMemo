/** 앱을 끝내는 차례: 저장한다 → 못 했으면 묻는다 → 마무리한다. 그사이에 켜 달라고 온 것은 잃지 않는다. Electron에 의존하지 않는다 */
export interface QuitHost<T> {
  /** 모두 저장한다. 저장하지 못해 사용자가 돌아가기를 골랐으면 false */
  save(): Promise<boolean>
  /** 맞추기와 백업을 마친다. 이제부터는 되돌리지 않는다 */
  finish(): Promise<void>
  quit(): void
  /** 끝내는 동안 온 것 가운데 마지막 것. over: 앱이 끝나므로 다시 켜서 해야 한다 */
  late(x: T, over: boolean): void
  /** 끝내지 않기로 했다 */
  stayed(): void
  /** 저장하다가 예외가 났다. 로그에 남긴다 */
  failed(e: unknown): void
}
export class Quitting<T> {
  private state: 'idle' | 'busy' | 'done' = 'idle'
  private waiting: { x: T } | null = null
  constructor(private o: QuitHost<T>) {}

  get on(): boolean {
    return this.state !== 'idle'
  }
  /** 끝내는 중이면 적어 두고 true */
  hold(x: T): boolean {
    if (this.on) this.waiting = { x }
    return this.on
  }
  /** 앱이 끝나려 한다. 지금 끝나도 되면 true */
  begin(): boolean {
    if (this.state === 'done') return true
    if (this.state === 'idle') {
      this.state = 'busy'
      // 예외를 놓치면 busy에 머물러 다시는 끌 수 없다. 저장됐는지 모르므로 끝내지 않고 돌아간다
      void this.o.save().then((ok) => (ok ? this.finish() : this.stay()), (e: unknown) => {
        this.o.failed(e)
        this.stay()
      })
    }
    return false
  }
  /** 저장은 끝났다. 데이터 폴더를 옮긴 뒤에는 저장을 건너뛰고 여기로 바로 온다 */
  async finish(): Promise<void> {
    if (this.state === 'done') return
    this.state = 'done'
    await this.o.finish()
    this.tell(true)
    // 기다릴 것이 없으면 여기까지 before-quit 안에서 온다. 그 안에서 다시 끝내면 창만 닫히고 앱이 남으므로 밖으로 나간 뒤 끝낸다
    setImmediate(() => this.o.quit())
  }
  private stay(): void {
    // 묻는 사이에 데이터 폴더를 옮겼으면 되돌리지 않는다
    if (this.state === 'done') return
    this.state = 'idle'
    this.tell(false)
    this.o.stayed()
  }
  private tell(over: boolean): void {
    const got = this.waiting
    this.waiting = null
    if (got) this.o.late(got.x, over)
  }
}
