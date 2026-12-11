import { expect, test } from '@playwright/test'

const chooseFile = 'انتخاب فایل'
const openSample = 'باز کردن نمونهٔ ساختگی'
const clearReport = 'پاک کردن گزارش'

test('loads the synthetic demo and displays the overlap and a left-to-right URL', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: openSample }).click()
  await expect(page.locator('.cue')).toHaveCount(4)
  await expect(page.getByRole('heading', { name: 'کپشن 2', exact: true })).toBeVisible()
  await expect(page.locator('.cue-issue').filter({ hasText: 'هم‌پوشانی' })).toHaveCount(2)

  const preview = page.locator('.preview-text').nth(1)
  await expect(preview).toHaveAttribute('dir', 'rtl')
  await expect(preview).toHaveText('نسخهٔ ۲ (Beta) را در https://example.com/guide?v=2 ببینید.')
  const url = preview.locator('bdi')
  await expect(url).toHaveAttribute('dir', 'ltr')
  await expect(url).toHaveText('https://example.com/guide?v=2')
  await expect(preview.locator('a')).toHaveCount(0)
  const [first, last] = await url.evaluate((node) => {
    const text = node.firstChild!
    const range = document.createRange()
    range.setStart(text, 0)
    range.setEnd(text, 1)
    const firstX = range.getBoundingClientRect().left
    range.setEnd(text, text.textContent!.length)
    range.setStart(text, text.textContent!.length - 1)
    return [firstX, range.getBoundingClientRect().left]
  })
  expect(first).toBeLessThan(last)
})

test('imports literal source, generates no requests or storage, and discards it on clear or reload', async ({ page, context, baseURL }) => {
  const requests: { url: string; method: string; body: string | null }[] = []
  context.on('request', (request) => {
    requests.push({ url: request.url(), method: request.method(), body: request.postData() })
  })
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  expect(requests.length).toBeGreaterThan(0)
  for (const request of requests) {
    expect(new URL(request.url).origin).toBe(new URL(baseURL!).origin)
    expect(request.method).toBe('GET')
    expect(request.body).toBeNull()
  }
  expect(await page.evaluate(() => document.fonts.check('15px "Vazirmatn Variable"', 'متن'))).toBe(true)
  requests.length = 0

  const source = '  متنِ ۲ (Beta, ā) و می‌رود.\r\n<img src="/hira-marker.png" onerror="window.subtitleRan=true">\r\n<script>window.subtitleRan=true</script>  '
  const file = {
    name: 'synthetic-privacy-test.srt',
    mimeType: 'application/x-subrip',
    buffer: Buffer.from(`\uFEFF1\r\n00:00:00,000 --> 00:00:03,000\r\n${source}\r\n`),
  }
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: chooseFile }).click()
  await (await chooser).setFiles(file)
  await expect(page.locator('.report-filename')).toHaveText(file.name)
  expect(await page.locator('.original-text').textContent()).toBe(source)
  const previewLines = await page.locator('.preview-line').allTextContents()
  expect(previewLines.join('\r\n')).toBe(source)
  await expect(page.locator('.cue-text :is(img, script)')).toHaveCount(0)
  expect(await page.evaluate(() => 'subtitleRan' in window)).toBe(false)
  await page.waitForLoadState('networkidle')

  const storage = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    databases: await indexedDB.databases(),
    cache: await caches.keys(),
    workers: await navigator.serviceWorker.getRegistrations(),
    cookies: document.cookie,
  }))
  expect(storage).toEqual({ local: 0, session: 0, databases: [], cache: [], workers: [], cookies: '' })
  expect(requests).toEqual([])
  expect(errors).toEqual([])

  await page.getByRole('button', { name: clearReport }).click()
  await expect(page.locator('.cue')).toHaveCount(0)
  await expect(page.getByRole('button', { name: chooseFile })).toBeFocused()
  await page.locator('#file-input').setInputFiles(file)
  await expect(page.locator('.report-filename')).toHaveText(file.name)
  await page.waitForLoadState('networkidle')
  expect(requests).toEqual([])
  await page.reload()
  await expect(page.locator('.cue')).toHaveCount(0)
  await expect(page.locator('#file-input')).toHaveValue('')
})

test('the production content policy blocks even a same-origin fetch', async ({ page }) => {
  await page.goto('/')
  const directive = await page.evaluate(async () => {
    const violation = new Promise<string>((resolve) => {
      document.addEventListener('securitypolicyviolation', (event) => resolve(event.effectiveDirective), { once: true })
    })
    const succeeded = await fetch('/privacy-probe').then(() => true, () => false)
    return succeeded ? 'request allowed' : violation
  })
  expect(directive).toBe('connect-src')
})

test('accepts a single dropped SRT and fits a narrow phone without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('/')
  const dropFiles = (names: string[]) => page.evaluateHandle((names) => {
    const data = new DataTransfer()
    for (const name of names) {
      data.items.add(new File([
        '14\n00:00:00,000 --> 00:00:05,000\nنسخهٔ (12) در https://example.test/a-long-url-without-spaces-for-mobile-layout',
      ], name))
    }
    return data
  }, names)
  const dropzone = page.locator('#dropzone')
  await dropzone.dispatchEvent('drop', { dataTransfer: await dropFiles(['one.srt', 'two.srt']) })
  await expect(page.getByRole('status')).toHaveText('یک فایل با پسوند SRT انتخاب کنید.')
  await dropzone.dispatchEvent('drop', { dataTransfer: await dropFiles(['one.srt']) })
  await expect(page.getByRole('heading', { name: 'کپشن 14', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
