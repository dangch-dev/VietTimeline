// Mở Chrome có cửa sổ, Playwright thao tác thử rồi ngắt kết nối. Tab vẫn ở lại để xem tiếp.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const URL = process.env.URL ?? 'http://localhost:5199/'
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'

// Hồ sơ riêng, không đụng tới Chrome bạn đang dùng.
const profile = mkdtempSync(join(tmpdir(), 'viettimeline-chrome-'))
spawn(CHROME, [`--remote-debugging-port=0`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--start-maximized', URL], {
  detached: true,
  stdio: 'ignore',
}).unref()

let browser
for (let i = 0; i < 40 && !browser; i++) {
  await new Promise((r) => setTimeout(r, 250))
  try {
    // Chrome tự chọn cổng trống và ghi vào hồ sơ riêng, nên không thể nối nhầm sang Chrome khác.
    const port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`)
  } catch {
    // Chrome chưa sẵn sàng, thử lại.
  }
}
if (!browser) throw new Error('Không nối được vào Chrome')

const page = browser.contexts()[0].pages().find((p) => p.url().startsWith(URL)) 
if (!page) throw new Error('Không thấy tab VietTimeline')
await page.waitForSelector('[data-event]')
const pause = (ms) => page.waitForTimeout(ms)
const pick = (name) => page.getByRole('radio', { name, exact: true }).check({ force: true })

await pick('Cốt lõi')
await pause(900)
// Lướt qua các thời kỳ để thấy màu đổi theo.
for (const id of ['hai-ba-trung', 'hoang-sa', 'can-vuong-1885', 'bach-dang-1288']) {
  await page.evaluate((x) => (location.hash = `muc=core&sk=${x}`), id)
  await pause(1500)
}
await page.locator('[data-event="bach-dang-1288"] h3 button').click()
await page.getByRole('button', { name: 'Bắt đầu' }).click({ timeout: 20000 })
await pause(5000)
await page.screenshot({ path: 'tests/screenshots/chrome-that.png' })
console.log('Tab đang mở tại', page.url())
process.exit(0) // Chỉ ngắt kết nối, Chrome chạy độc lập nên không bị đóng.
