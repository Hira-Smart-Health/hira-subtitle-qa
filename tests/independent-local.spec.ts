import { expect, test } from '@playwright/test'

const cues = [
 ['00:00:00,800 --> 00:00:03,100', 'امروز نسخهٔ ۱۲ را در Resolve (1080p) می‌بینیم.'],
 ['00:00:03,200 --> 00:00:06,400', 'نمونه در https://example.org/demo?q=2 است.\r\nنیم‌فاصله سر جایش می‌ماند.'],
 ['00:00:06,050 --> 00:00:09,500', 'این کپشن با کپشن قبلی هم‌پوشانی دارد.'],
 ['00:00:11,000 --> 00:00:10,500', 'پایان عمداً پیش از شروع است.'],
 ['00:00:12,000 --> 00:00:17,000', 'این سطر عمداً بلند است تا ببینیم گزارش مکان دقیق متن نیازمند بازبینی را به تدوینگر نشان می‌دهد.'],
] as const
test('independent Persian editing sample on desktop and mobile', async ({ page }) => {
 const requests: string[] = []
 const errors: string[] = []
 page.on('request', (r) => requests.push(r.url()))
 page.on('pageerror', (e) => errors.push(e.message))
 await page.goto('/', {waitUntil:'networkidle'})
 requests.length = 0
 const file = {name:'hira-independent.srt', mimeType:'application/x-subrip', buffer:Buffer.from('\uFEFF'+cues.map(([time, text], i) => `${i+1}\r\n${time}\r\n${text}`).join('\r\n\r\n'))}
 await page.locator('#file-input').setInputFiles(file)
 await expect(page.locator('.cue')).toHaveCount(5)
 for (const [i,[time,source]] of cues.entries()) {
  const cue = page.locator('.cue').nth(i)
  await expect(cue.locator('.cue-title')).toHaveText(`کپشن ${i+1}`)
  await expect(cue.locator('.cue-time')).toHaveText(time)
  expect(await cue.locator('.original-text').textContent()).toBe(source)
 }
 await expect(page.locator('.cue').nth(1).locator('bdi').filter({hasText:'https://example.org/demo?q=2'})).toHaveAttribute('dir','ltr')
 for(const i of [1,2]) await expect(page.locator('.cue').nth(i)).toContainText('هم‌پوشانی دارد')
 await expect(page.locator('.cue').nth(3)).toContainText('زمان پایان باید بعد از زمان آغاز باشد')
 await expect(page.locator('.cue').nth(4)).toContainText('حد پیشنهادی')
 await page.setViewportSize({width:360,height:800})
 await expect(page.locator('.preview-text').first()).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360)
 await page.waitForLoadState('networkidle')
 expect(requests).toEqual([])
 expect(errors).toEqual([])
})
