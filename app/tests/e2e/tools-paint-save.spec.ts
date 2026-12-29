/** 그림 편집: 기록의 그림을 열어 저장하기, 이어서 하기. 가린 것과 원래 그림이 어디에 남는지 파일로 확인한다 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { content, drafts, entry, filesIn, isSaved, mark, nameOf, names, note, openNote, ref, sha, state, written } from './paint-note'
import { app, closeEditor, crash, create, digest, dir, dot, drag, forgive, look, openEditor, page, paintTests, w } from './paint-rig'

test.describe('기록의 그림', () => {
  paintTests([], false)

  test('고치면 새 그림으로 넣고 본문의 그 그림만 바꾼다. 원래 그림은 그대로다', async () => {
    await note()
    const [file] = filesIn('attachments')
    const was = sha(file!)
    const text = await content()
    await openNote()
    await expect(w.getByRole('tab', { name: '화면.png' })).toBeVisible()
    await w.keyboard.press('b')
    await drag([50, 300], [550, 300])
    await expect.poll(() => drafts().length).toBe(1)
    await w.keyboard.press('Control+s')
    await expect(w.getByText('고친 그림을 기록에 넣었습니다.', { exact: false })).toBeVisible()
    await look('save-new')
    await isSaved()
    const [one, two] = filesIn('attachments').map(nameOf)
    expect([one, two]).toEqual(['화면.png', '화면_편집.png'])
    expect(sha(file!)).toBe(was)
    expect(await content()).toBe(text.replace(/화면\.png/, '화면_편집.png'))
    expect(filesIn('PictureDrafts')).toEqual([])
    // 한 장이면 다시 고칠 레이어를 따로 두지 않는다
    expect(filesIn('ImageLayers')).toEqual([])

    // 레이어를 얹어 다시 저장하면 만든 그림을 바꾼다
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.layers.add()
      await paint.select.shape({ type: 'rect', x: 10, y: 10, w: 40, h: 40 }, 'replace', '고르기', 'x')
      await paint.pour.flood('#0090ff')
      await paint.select.none()
    })
    const seen = await digest()
    await w.keyboard.press('Control+s')
    await isSaved()
    expect(filesIn('attachments').map(nameOf)).toEqual(['화면.png', '화면_편집.png'])
    expect(filesIn('ImageLayers')).toHaveLength(1)
    expect(filesIn('PictureDrafts')).toEqual([])

    // 닫고 다시 열면 레이어가 그대로다
    await closeEditor()
    await openNote(0, ref.replace('화면.png', '화면_편집.png'))
    expect(await names()).toEqual(['pixels:바탕', 'pixels:레이어 2'])
    expect(await digest()).toBe(seen)
  })

  test('가리고 저장하면 원래 그림과 숨긴 레이어의 내용이 어디에도 남지 않는다', async () => {
    await note()
    const [file] = filesIn('attachments')
    const text = await content()
    const original = readFileSync(file!)
    await openNote()
    await w.evaluate(async () => {
      const { paint, state: s } = window.paintRig
      await paint.layers.copy(s.getState().doc!.active)
      await paint.layers.patch(s.getState().doc!.active, { hidden: true }, '숨기기', 'x')
    })
    await mark('cover', [190, 90, 130, 130])
    await expect.poll(() => drafts().length).toBe(1)
    await w.keyboard.press('Control+s')
    const ask = w.getByRole('dialog', { name: '원래 그림을 지울까요?' })
    await expect(ask.getByText('첨부와 휴지통에 남기지 않습니다.', { exact: false })).toBeVisible()
    await look('save-cover')
    await ask.getByRole('button', { name: '지우고 저장' }).click()
    await isSaved()
    expect(filesIn('attachments')).toEqual([file])
    expect(await content()).toBe(text)
    expect(filesIn('PictureDrafts')).toEqual([])
    expect(filesIn().filter((f) => readFileSync(f).includes(original.subarray(60, 124)))).toEqual([])
    // 되돌리기 목록도 비운다
    expect(await state((x) => x.doc!.steps.length)).toBe(1)
    const covered = async (): Promise<void> => {
      for (const [x, y] of [[200, 100], [250, 150], [299, 199]] as const) {
        const [r, g] = (await dot(x, y))!
        expect([r, g], `${x},${y}`).not.toEqual([192, 0])
      }
    }
    await covered()
    await closeEditor()
    await openNote()
    expect((await names()).length).toBeGreaterThan(1)
    // 레이어를 하나씩만 보이게 해도 가린 자리의 내용이 없다
    const ids = await state((x) => x.doc!.layers.map((l) => l.id))
    for (const id of ids) {
      await w.evaluate(async ([all, one]) => {
        for (const l of all) await window.paintRig.paint.layers.patch(l, { hidden: l !== one, locked: false }, '보기', 'x')
      }, [ids, id] as const)
      await covered()
    }
  })

  test('가려도 원래 그림을 남기기로 하면 새 그림으로 넣는다', async () => {
    await note()
    const was = sha(filesIn('attachments')[0]!)
    await openNote()
    await mark('mosaic', [190, 90, 130, 130])
    await w.keyboard.press('Control+s')
    const ask = w.getByRole('dialog', { name: '원래 그림을 지울까요?' })
    await expect(ask.getByText('모자이크한 글자는 맞혀 볼 수 있습니다.', { exact: false })).toBeVisible()
    await ask.getByRole('switch').click()
    await w.getByRole('dialog', { name: '새 그림으로 넣을까요?' }).getByRole('button', { name: '저장' }).click()
    await isSaved()
    const files = filesIn('attachments')
    expect(files.map(nameOf)).toEqual(['화면.png', '화면_편집.png'])
    expect(sha(files[0]!)).toBe(was)
    expect(await content()).toContain('화면_편집.png')
  })

  test('취소하면 아무것도 바꾸지 않고 이어 하기도 남는다', async () => {
    await note()
    const was = sha(filesIn('attachments')[0]!)
    await openNote()
    await mark('cover', [190, 90, 130, 130])
    await w.keyboard.press('Control+s')
    await w.getByRole('dialog').getByRole('button', { name: '취소' }).click()
    await expect.poll(() => drafts().length).toBe(1)
    expect(sha(filesIn('attachments')[0]!)).toBe(was)
    expect(await state((x) => [x.saving, x.files[0]!.changed])).toEqual([false, true])
    expect(await names()).toEqual(['pixels:바탕', 'mark:가리기'])
  })

  test('화살표만 얹은 그림은 주석 창에서도 레이어로 열린다', async () => {
    await note()
    await openNote()
    await mark('arrow', [50, 50, 100, 60])
    await w.keyboard.press('Control+s')
    await isSaved()
    const v = readFileSync(filesIn('ImageLayers')[0]!)
    expect(JSON.parse(v.subarray(40, 40 + v.readUInt32BE(36)).toString()).v).toBe(1)
    await closeEditor()
    await openNote(0, ref.replace('화면.png', '화면_편집.png'))
    expect(await names()).toEqual(['pixels:바탕', 'mark:화살표'])
  })

  test('비치는 곳이 있는 JPEG는 PNG로 넣는다. 같은 그림이 둘이면 연 자리의 것만 바꾼다', async () => {
    await note('사진.jpg')
    await page.evaluate(async ([e, r]) => {
      const { content: c } = (await window.snotion.entries.get(e!))!
      await window.snotion.entries.update(e!, { content: `${c}\n\`![a](${r})\`\n\n![둘째](<${r}#snotion-width=240>)\n` })
    }, [entry, ref])
    await openNote(1)
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.select.shape({ type: 'rect', x: 0, y: 0, w: 60, h: 60 }, 'replace', '고르기', 'x')
      await paint.select.erase()
    })
    await w.keyboard.press('Control+s')
    await isSaved()
    expect(filesIn('attachments').map(nameOf)).toEqual(['사진.jpg', '사진_편집.png'])
    const text = await content()
    expect(text).toContain(`![화면](<${ref}>)`)
    expect(text).toContain(`\`![a](${ref})\``)
    expect(text).toMatch(/!\[둘째\]\(<?[^)>]+사진_편집\.png#snotion-width=240>?\)/)
  })

  test('본문의 그림 막대에서 열고, 저장하면 열어 둔 기록에 바로 보인다', async () => {
    await note()
    await page.evaluate((e) => window.snotion.entries.get(e).then((x) => window.snotion.entries.update(e, { content: `${x!.content}\n${x!.content}` })), entry)
    await app.evaluate(({ BrowserWindow }, arg) =>
      BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), entry)
    const images = page.locator('[data-body] .image img')
    await expect(images).toHaveCount(2)
    await images.nth(1).click()
    const bar = page.getByRole('toolbar', { name: '이미지' })
    await openEditor(() => bar.getByRole('button', { name: '그림 편집' }).click())
    await expect.poll(() => state((x) => x.doc !== null)).toBe(true)
    await mark('arrow', [50, 50, 200, 100])
    await w.keyboard.press('Control+s')
    await isSaved()
    await expect(images.nth(1)).toHaveAttribute('src', /%ED%8E%B8%EC%A7%91|편집/)
    await expect(images.nth(0)).not.toHaveAttribute('src', /%ED%8E%B8%EC%A7%91|편집/)
    // 다시 저장하면 파일만 바뀐다. 화면은 바뀐 파일을 다시 읽는다
    await mark('arrow', [50, 200, 200, 100])
    await w.keyboard.press('Control+s')
    await isSaved()
    await expect(images.nth(1)).toHaveAttribute('src', /\?v=1$/)
    // 이미 연 그림을 다시 열면 창을 하나 더 만들지 않고 그 그림을 보인다
    await images.nth(1).click()
    await bar.getByRole('button', { name: '그림 편집' }).click()
    await expect.poll(() => state((x) => x.files.length)).toBe(1)
    expect(app.windows()).toHaveLength(2)
  })

  test('편집을 막아 둔 기록에는 저장하지 않고 까닭을 알린다', async () => {
    await note()
    await openNote()
    await mark('arrow', [50, 50, 100, 60])
    await page.evaluate((e) => window.snotion.entries.update(e, { isLocked: true }), entry)
    await w.keyboard.press('Control+s')
    await expect(w.getByText('편집을 막아 둔 기록입니다.', { exact: false })).toBeVisible()
    await expect.poll(() => state((x) => [x.saving, x.files[0]!.changed])).toEqual([false, true])
    expect(filesIn('attachments')).toHaveLength(1)
    forgive('편집을 막아 둔 기록입니다.')
    await expect(page.evaluate(([r, e]) => window.snotion.paint.edit(r!, e!, 0), [ref, entry])).rejects.toThrow('막아 둔')
  })
})

test.describe('이어서 하기', () => {
  paintTests()

  test('고치다가 갑자기 꺼져도 다시 켜서 이어서 한다', async () => {
    await create(900, 700)
    await w.keyboard.press('b')
    await drag([100, 100], [800, 600])
    await mark('arrow', [50, 50, 300, 200])
    await w.evaluate(() => window.paintRig.paint.layers.add())
    await drag([100, 600], [800, 100])
    const seen = await digest()
    const list = await names()
    await expect.poll(() => drafts().length).toBe(1)
    await written()
    await expect(w.getByText('편집 중인 상태를 저장해 두었습니다')).toBeVisible()
    await crash()
    await openEditor()
    await expect(w.getByRole('heading', { name: '저장하지 않은 그림이 있습니다' })).toBeVisible()
    await look('start-left')
    await w.getByRole('button', { name: '이어서 하기' }).click()
    await expect.poll(() => state((x) => x.doc?.w ?? 0)).toBe(900)
    expect(await digest()).toBe(seen)
    expect(await names()).toEqual(list)
    expect(await state((x) => x.files[0]!.changed)).toBe(true)
    // 새 파일에 다 적으면 앞의 파일을 지운다
    await expect.poll(() => drafts().length).toBe(1)

    // 버리고 닫으면 남지 않는다
    await w.keyboard.press('Control+w')
    await w.getByRole('dialog').getByRole('button', { name: '버리고 닫기' }).click()
    await expect.poll(drafts).toEqual([])
    await expect(w.getByText('고칠 그림을 열어 주세요')).toBeVisible()
    await expect(w.getByRole('heading', { name: '저장하지 않은 그림이 있습니다' })).toHaveCount(0)
  })

  test('저장한 때로 되돌아가면 남기지 않고, 파일로 내보내도 지운다', async () => {
    await create(600, 400)
    await w.keyboard.press('b')
    await drag([100, 100], [500, 300])
    await expect.poll(() => drafts().length).toBe(1)
    await w.keyboard.press('Control+z')
    await expect.poll(drafts).toEqual([])
    await w.keyboard.press('Control+y')
    await expect.poll(() => drafts().length).toBe(1)
    const at = join(dir, '내보낸 그림.png')
    await app.evaluate(({ dialog }, filePath) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath })) as typeof dialog.showSaveDialog }, at)
    await w.keyboard.press('Control+Shift+s')
    await w.getByRole('button', { name: '저장할 곳 고르기' }).click()
    await isSaved()
    expect(existsSync(at)).toBe(true)
    expect(filesIn('PictureDrafts')).toEqual([])
    // 내보낸 뒤에도 되돌릴 수 있고, 고치면 다시 적는다
    await w.keyboard.press('Control+z')
    await expect.poll(() => drafts().length).toBe(1)
  })
})

test.describe('기록에 없던 그림', () => {
  paintTests()
  const today = (): Promise<string> => page.evaluate(async () => {
    const d = new Date()
    const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
    return (await window.snotion.entries.journal(day))?.content ?? ''
  })
  const ask = () => w.getByRole('dialog', { name: '어디에 넣을까요?' })

  test('오늘 일지, 할 일, 다른 기록에 넣고, 다음에는 그 자리에 저장한다', async () => {
    await page.evaluate(() => window.snotion.entries.create({ title: '주간 보고', content: '처음 글' }))
    await create(600, 400)
    await mark('arrow', [50, 50, 200, 100])
    await w.keyboard.press('Control+s')
    await expect(ask()).toBeVisible()
    await look('place')
    await w.keyboard.press('Enter')
    await expect(w.getByText('에 붙였습니다.', { exact: false })).toBeVisible()
    await isSaved()
    expect(await today()).toMatch(/!\[시험\]\([^)]+\/시험\.png\)/)
    expect(filesIn('PictureDrafts')).toEqual([])
    // 이제 집이 있다. 다시 저장하면 묻지 않고 그 그림을 바꾼다
    await mark('arrow', [300, 50, 200, 100])
    const before = sha(filesIn('attachments')[0]!)
    await w.getByRole('button', { name: '다른 저장 방법' }).click()
    await expect(w.getByRole('menuitem', { name: '기록에 붙이기…' })).toBeVisible()
    await look('save-menu')
    await w.getByRole('menuitem', { name: /의 그림 바꾸기/ }).click()
    await expect(w.getByText('기록의 그림을 바꿨습니다.', { exact: false })).toBeVisible()
    await isSaved()
    expect(filesIn('attachments')).toHaveLength(1)
    expect(sha(filesIn('attachments')[0]!)).not.toBe(before)

    // 할 일로
    await w.getByRole('button', { name: '다른 저장 방법' }).click()
    await w.getByRole('menuitem', { name: '기록에 붙이기…' }).click()
    await ask().getByRole('button', { name: '할 일로' }).click()
    await w.keyboard.type('화면 확인')
    await w.keyboard.press('Enter')
    await expect.poll(today).toContain('- [ ] 화면 확인')
    await isSaved()

    // 다른 기록에. 있던 글은 그대로다
    await w.getByRole('button', { name: '다른 저장 방법' }).click()
    await w.getByRole('menuitem', { name: '기록에 붙이기…' }).click()
    await ask().getByRole('button', { name: '다른 기록에' }).click()
    await w.keyboard.type('주간')
    await expect(ask().getByRole('option')).toHaveText(['주간 보고'])
    await look('place-entry')
    await w.keyboard.press('Enter')
    await expect(w.getByText('‘주간 보고’에 붙였습니다.', { exact: false })).toBeVisible()
    await isSaved()
    expect(filesIn('attachments')).toHaveLength(3)
    // 이름이 같으면 번호가 붙고, 탭에는 첨부의 이름이 보인다
    await expect(w.getByRole('tab', { name: '시험_1.png' })).toBeVisible()
  })
  test('가린 채 넣으면 되돌릴 수 없다고 알리고, 앱에는 가린 그림만 남는다', async () => {
    await create(600, 400)
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.select.shape({ type: 'rect', x: 200, y: 100, w: 100, h: 100 }, 'replace', '고르기', 'x')
      await paint.pour.flood('#c00000')
      await paint.select.none()
    })
    await mark('cover', [190, 90, 130, 130])
    await expect.poll(() => drafts().length).toBe(1)
    await w.keyboard.press('Control+s')
    await expect(ask().getByText('저장하면 되돌릴 수 없습니다.', { exact: false })).toBeVisible()
    await w.keyboard.press('Enter')
    await isSaved()
    expect(filesIn('PictureDrafts')).toEqual([])
    expect(await state((x) => x.doc!.steps.length)).toBe(1)
    await w.evaluate(async () => {
      const { paint, state: s } = window.paintRig
      for (const l of s.getState().doc!.layers.slice(1)) await paint.layers.patch(l.id, { hidden: true }, '숨기기', 'x')
    })
    const [r, g] = (await dot(250, 150))!
    expect([r, g]).not.toEqual([192, 0])
  })
})
