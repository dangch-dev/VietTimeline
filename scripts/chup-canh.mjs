// Chụp ảnh thẻ cho từng mốc từ chính khung cảnh 3D.
// Cần chạy trước: npm run dev -- --port 5199
// Dùng: npm run chup-canh [-- <id> <id> ...] [--cao-trao]  (--cao-trao chụp đoạn phim vào tests/screenshots)
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2)
const finale = args.includes('--cao-trao')
const only = args.filter((a) => !a.startsWith('--'))
const dir = 'src/content/events'
const all = readdirSync(dir).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).map((e) => e.id))
const ids = only.length ? all.filter((id) => only.some((o) => id.startsWith(o))) : all
const out = finale ? 'tests/screenshots/cao-trao' : 'public/canh'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const queue = [...ids]
let bad = 0
await Promise.all(
  Array.from({ length: 3 }, async () => {
    // Dựng gấp đôi rồi thu về 960 x 600 để nét vẽ mảnh và gọn.
    const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 2 })
    let errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    for (let id; (id = queue.shift()); ) {
      errors = []
      try {
        await page.goto(`${process.env.URL ?? 'http://localhost:5199'}/?canh=${id}&${finale ? 'cao-trao' : 'poster'}=1`)
        await page.waitForFunction(() => window.__sanSang, null, { timeout: 25000 })
        await page.screenshot({ path: `${out}/${id}.jpg`, type: 'jpeg', quality: 82, scale: 'css' })
        // Truyện nhiều hồi: thêm ảnh cho trò xếp thứ tự và ôn bài.
        const more = finale ? [] : ((await page.evaluate(() => window.__anh)) ?? []).filter((n) => n !== 'the')
        if (more.length) mkdirSync(`${out}/${id}`, { recursive: true })
        for (const n of more) {
          await page.goto(`${process.env.URL ?? 'http://localhost:5199'}/?canh=${id}&anh=${n}`)
          await page.waitForFunction(() => window.__sanSang, null, { timeout: 25000 })
          await page.screenshot({ path: `${out}/${id}/${n}.jpg`, type: 'jpeg', quality: 82, scale: 'css' })
        }
      } catch (e) {
        errors.push(e.message.split('\n')[0])
      }
      if (errors.length) bad++
      console.log(errors.length ? `LỖI ${id}: ${errors.slice(0, 3).join(' | ')}` : `xong ${id}`)
    }
  }),
)
await browser.close()
if (bad) process.exitCode = 1
