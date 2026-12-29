/** 말한 글, 달력의 날짜, 그림에서 일정과 할 일 만들기. 글자 읽기는 진짜다 */
import { expect, test } from '@playwright/test'
import { say } from '../unit/services/ai/server'
import { answer, app, asked, call, command, connect, day, dialog, entries, item, items, page, planTests, server, shot, tasks } from './ai-plan-rig'

planTests()

test('AI를 잇지 않았으면 단추와 메뉴, 명령이 없다. 설정에서 이으면 바로 보인다', async () => {
  const add = page.getByRole('button', { name: 'AI로 일정 만들기' })
  await expect(page.getByRole('combobox', { name: '할 일 추가' }).first()).toBeVisible()
  await expect(add).toHaveCount(0)
  await command('command_palette')
  await page.getByRole('combobox', { name: '명령 실행' }).fill('>AI로 일정')
  await expect(page.getByRole('option', { name: /AI로 일정 만들기/ })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await command('settings')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByRole('tab', { name: 'AI', exact: true }).or(settings.getByRole('button', { name: 'AI', exact: true })).click()
  await settings.getByLabel('주소').fill(server.url.replace('http://', ''))
  await settings.getByRole('button', { name: '연결 확인' }).click()
  await settings.getByRole('button', { name: '이 모델로 잇기' }).click()
  await expect(settings.getByRole('button', { name: '이 모델로 잇기' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(add.first()).toBeVisible()
  await command('command_palette')
  await page.getByRole('combobox', { name: '명령 실행' }).fill('>AI로 일정')
  await page.getByRole('option', { name: /AI로 일정 만들기/ }).click()
  await expect(dialog().getByRole('textbox', { name: '일정 글' })).toBeEmpty()
  expect(asked()).toHaveLength(0)
})

test('할 일 칸의 긴 말에서 여러 건을 받고, 누를 때만 만든다. Enter는 지금처럼 바로 더한다', async () => {
  await connect()
  const box = page.getByRole('combobox', { name: '할 일 추가' }).first()
  await box.fill('바로 더할 일')
  await box.press('Enter')
  await expect.poll(async () => (await tasks()).map((t) => t.text)).toContain('바로 더할 일')
  expect(asked()).toHaveLength(0)

  const words = '다음 주 화요일 3시 회의, 모레부터 사흘 출장, 견적서 보내기'
  answer(items(
    item({ title: '주간 회의', date: day(8), start: '15:00', from: '다음 주 화요일 3시 회의' }),
    item({ title: '출장', date: day(2), until: day(4), from: '모레부터 사흘 출장' }),
    item({ kind: 'task', title: '견적서 보내기', from: '견적서 보내기' })
  ))
  await box.fill(words)
  await page.getByRole('button', { name: 'AI로 일정 만들기' }).first().click()
  const events = dialog().getByRole('form', { name: '일정 만들기' })
  await expect(events).toHaveCount(2)
  await expect(dialog().getByRole('textbox', { name: '일정 글' })).toHaveValue(words)
  await expect(dialog().getByText('모레부터 사흘 출장', { exact: true })).toBeVisible()
  expect(asked()).toHaveLength(1)
  expect(asked()[0]).toContain(`Today is ${day(0)}`)
  expect((await entries()).filter((e) => e.title === '주간 회의')).toHaveLength(0)
  await shot('plan-cards')

  await events.first().getByRole('button', { name: '만들기' }).click()
  await expect.poll(async () => (await entries()).find((e) => e.title === '주간 회의')).toMatchObject({ entryDate: day(8), startTime: '15:00' })
  // 일정을 할 일로, 할 일을 일정으로 바꾼다
  await dialog().getByRole('button', { name: '할 일로 바꾸기' }).first().click()
  const todo = dialog().getByRole('form', { name: '할 일 만들기' })
  await expect(todo).toHaveCount(2)
  await todo.first().getByRole('button', { name: '만들기' }).click()
  await expect.poll(async () => (await tasks()).map((t) => `${t.text} ${t.dueDate}`)).toContain(`출장 ${day(2)}`)
  await expect(todo).toHaveCount(1)
  await dialog().getByRole('button', { name: '일정으로 바꾸기' }).click()
  await expect(dialog().getByText('날짜를 고르세요.')).toBeVisible()
  await expect(events.getByRole('button', { name: '만들기' })).toBeDisabled()
  // 처리하지 않은 카드가 남았으므로 칸의 글도 남는다
  await page.keyboard.press('Escape')
  await expect(dialog()).toHaveCount(0)
  await expect(box).toHaveValue(words)
})

test('해가 없는 날짜는 앞날로 정해 알리고, 못 찾으면 알리며, 깨진 답은 까닭을 보인다', async () => {
  await connect()
  await command('ai_plan')
  const text = dialog().getByRole('textbox', { name: '일정 글' })
  const [, month, date] = day(1).split('-').map(Number)
  const written = `${month}월 ${date}일 회의`
  answer(items(item({ date: `${day(0).slice(0, 4)}-${day(1).slice(5)}`, from: written })))
  await text.fill(written)
  await text.press('ControlOrMeta+Enter')
  await expect(dialog().getByText(`글에 연도가 없어 ${day(1).slice(0, 4)}년으로 정했습니다.`)).toBeVisible()
  await expect(dialog().getByRole('form', { name: '일정 만들기' }).getByLabel('날짜')).toHaveValue(day(1))

  answer(items())
  await dialog().getByRole('button', { name: '일정 찾기' }).click()
  await expect(dialog().getByText('일정이나 할 일을 찾지 못했습니다.', { exact: false })).toBeVisible()
  await expect(text).toHaveValue(written)

  answer(() => say('일정이 없는 것 같습니다'))
  await dialog().getByRole('button', { name: '일정 찾기' }).click()
  await expect(dialog().getByRole('alert')).toContainText('답을 읽지 못했습니다')
  await expect(text).toHaveValue(written)
})

test('달력의 날짜를 우클릭하면 글에 날짜가 없는 것을 그날에 둔다. 좁고 어두운 화면', async () => {
  await connect()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 700))
  await call('settings.set', 'theme', 'Dark')
  await command('go_calendar')
  const calendar = page.locator('main')
  await calendar.getByRole('button', { name: /15일/ }).first().click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'AI로 일정 만들기' }).click()
  const picked = `${day(0).slice(0, 8)}15`
  answer(items(item({ title: '팀 회의', start: '10:00', from: '10시 팀 회의' })))
  const text = dialog().getByRole('textbox', { name: '일정 글' })
  await text.fill('10시 팀 회의')
  await dialog().getByRole('button', { name: '일정 찾기' }).click()
  await expect(dialog().getByRole('form', { name: '일정 만들기' }).getByLabel('날짜')).toHaveValue(picked)
  await expect(dialog().getByText('날짜가 없는 것은', { exact: false })).toBeVisible()
  await shot('plan-dark-narrow')
})

/** 흰 바탕에 글을 적은 PNG를 화면 안에서 만든다. base64로 돌려준다 */
const picture = (): Promise<string> => page.evaluate(async () => {
  const canvas = new OffscreenCanvas(480, 160)
  const g = canvas.getContext('2d')!
  g.fillStyle = 'white'
  g.fillRect(0, 0, 480, 160)
  g.fillStyle = '#111'
  g.font = "24px 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
  g.fillText('자재 점검 회의', 30, 60)
  g.fillText('오후 3시 2층 회의실', 30, 110)
  let out = ''
  for (const b of new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())) out += String.fromCharCode(b)
  return btoa(out)
})

test('기록 속 그림의 우클릭과, 창에 붙여 넣거나 끌어 놓은 그림은 읽은 글을 보인 뒤에 보낸다', async () => {
  await connect()
  const { id } = await call<{ id: string }>('entries.create', { title: '알림판', content: '' })
  const png = await picture()
  const ref = await page.evaluate(async ({ base64, entry }) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    return (await window.snotion.attachments.addBytes(entry, bytes, 'board.png', 'image/png')).ref
  }, { base64: png, entry: id })
  await call('entries.update', id, { content: `![알림판](${ref})\n` })
  await command('open_entry', id)
  const image = page.locator('.ProseMirror img:not(.ProseMirror-separator)').first()
  await expect(image).toBeVisible()
  await image.click({ button: 'right' })
  await page.getByRole('menuitem', { name: '일정으로' }).click()
  const read = dialog().getByRole('textbox', { name: '읽은 글' })
  await expect(read).toHaveValue(/점검/, { timeout: 30_000 })
  // 살펴보기 전에는 보내지 않는다
  expect(asked()).toHaveLength(0)
  answer(items(item({ title: '자재 점검 회의', start: '15:00' })))
  await read.fill(`${await read.inputValue()}\n고친 줄`)
  await dialog().getByRole('button', { name: '일정 찾기' }).click()
  await expect(dialog().getByRole('form', { name: '일정 만들기' })).toBeVisible()
  expect(asked()[0]).toContain('고친 줄')
  await shot('plan-picture')
  await page.keyboard.press('Escape')

  for (const how of ['paste', 'drop'] as const) {
    await command('ai_plan')
    await expect(dialog()).toBeVisible()
    await dialog().getByRole('textbox', { name: '일정 글' }).fill('먼저 적은 글')
    await page.evaluate(({ base64, kind }) => {
      const data = new DataTransfer()
      data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], 'a.png', { type: 'image/png' }))
      const at = document.querySelector('[role="dialog"] textarea')!
      at.dispatchEvent(kind === 'paste' ? new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
        : new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))
    }, { base64: png, kind: how })
    await expect(dialog().getByRole('textbox', { name: '읽은 글' })).toHaveValue(/^먼저 적은 글\n[\s\S]*점검/, { timeout: 30_000 })
    await page.keyboard.press('Escape')
    await expect(dialog()).toHaveCount(0)
  }
  expect(asked()).toHaveLength(1)
})

test('찾는 중에 멈추거나 앱을 잠그면 서버와 끊고 아무것도 만들지 않는다', async () => {
  await connect()
  let closed = 0
  answer((_q, _n, res) => { res.on('close', () => { closed++ }); return undefined })
  await command('ai_plan')
  await dialog().getByRole('textbox', { name: '일정 글' }).fill('내일 회의')
  await dialog().getByRole('button', { name: '일정 찾기' }).click()
  await expect.poll(() => asked().length).toBe(1)
  await dialog().getByRole('button', { name: '멈추기' }).click()
  await expect.poll(() => closed).toBe(1)
  await expect(dialog().getByRole('textbox', { name: '일정 글' })).toHaveValue('내일 회의')
  await dialog().getByRole('button', { name: '일정 찾기' }).click()
  await expect.poll(() => asked().length).toBe(2)
  await page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.lock.lockNow()))
  await expect(dialog()).toHaveCount(0)
  await expect.poll(() => closed).toBe(2)
})
