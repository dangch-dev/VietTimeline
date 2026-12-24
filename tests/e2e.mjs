// Kiểm tra giao diện bằng Chrome cài sẵn. Cần `npm run dev -- --port 5199` đang chạy.
//   npm run e2e            bố cục dòng thời gian, lọc lớp, đổi màu, Sổ tay
//   npm run e2e -- --canh  chơi thử mọi cảnh từ lúc vào tới hết phim (thêm id để chọn cảnh, --hinh=nhe|dep chọn mức hình)
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const URL = process.env.URL ?? 'http://localhost:5199/'
const OUT = 'tests/screenshots'
mkdirSync(OUT, { recursive: true })
const args = process.argv.slice(2)
const events = readdirSync('src/content/events').flatMap((f) => JSON.parse(readFileSync(`src/content/events/${f}`, 'utf8')))

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
let bad = 0
const ok = (name, pass, extra = '') => {
  if (!pass) bad++
  console.log(`${pass ? 'ĐẠT ' : 'HỎNG'} ${name} ${extra}`)
}
async function open([width, height], hash = '', opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, ...opts })
  const look = args.find((a) => a.startsWith('--hinh='))?.slice(7)
  if (look) await ctx.addInitScript((q) => localStorage.setItem('viettimeline-hinh', q), look)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => ok(`lỗi trang ${hash}`, false, e.message))
  page.on('console', (m) => m.type() === 'error' && ok(`lỗi console ${hash}`, false, m.text()))
  await page.goto(URL + hash)
  await page.waitForSelector('[data-event]')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
  return page
}

async function play(id) {
  const page = await open([1100, 700], `#muc=deep&sk=${id}`)
  const btn = (name) => page.getByRole('button', { name })
  try {
    await btn('Vào chơi').click({ timeout: 25000 })
    await btn('Vào cảnh').click({ timeout: 25000 })
    const start = Date.now()
    while (!(await btn('Bỏ qua').count()) && Date.now() - start < 120000) {
      const b = page.locator('[role=dialog] .max-w-2xl button, [role=dialog] button.bg-nhan').first()
      await b.click({ timeout: 800 }).catch(() => {})
      await page.waitForTimeout(150)
    }
    // Phim có thể vừa hết, khi đó nút này không còn.
    await btn('Bỏ qua').click({ timeout: 1000 }).catch(() => {})
    await btn('Về dòng thời gian').click({ timeout: 15000 })
    ok(`chơi hết ${id}`, true, `${Math.round((Date.now() - start) / 1000)}s`)
  } catch (e) {
    await page.screenshot({ path: `${OUT}/ket-${id}.png` })
    ok(`chơi hết ${id}`, false, e.message.split('\n')[0])
  }
  await page.context().close()
}

const pool = async (jobs, n) => {
  const q = [...jobs]
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await q.shift()() }))
}

if (args.includes('--canh')) {
  const only = args.filter((a) => !a.startsWith('--'))
  // Truyện nhiều hồi có bài chơi thử riêng: npm run truyen
  const stories = readdirSync('src/world/stories').map((f) => f.replace('.ts', ''))
  await pool(events.filter((e) => !stories.includes(e.id)).filter((e) => !only.length || only.includes(e.id)).map((e) => () => play(e.id)), 4)
} else {
  const sizes = { 'may-tinh': [1440, 900], laptop: [1366, 650], 'may-tinh-bang': [820, 1180], 'dien-thoai': [390, 844] }
  const states = ['', '#lop=7&muc=core&sk=lam-son-1418', '#lop=3&muc=core&sk=hoang-sa', '#lop=9&muc=core&sk=hoi-nhap-1995', '#muc=core&sk=khang-phap-1858']
  await pool(
    Object.entries(sizes).flatMap(([name, size]) =>
      states.map((hash, i) => async () => {
        const p = await open(size, hash)
        await p.waitForTimeout(700)
        await p.screenshot({ path: `${OUT}/${name}-${i}.png` })
        const m = await p.evaluate(() => {
          const id = new URLSearchParams(location.hash.slice(1)).get('sk')
          const scroller = document.querySelector('[role=region]')
          const card = document.querySelector('[data-active=true]')
          const r = card?.getBoundingClientRect()
          return {
            id, active: card?.dataset.event,
            x: document.documentElement.scrollWidth - innerWidth,
            cut: scroller ? scroller.scrollHeight - scroller.clientHeight : 0,
            seen: !!r && r.left >= -1 && r.right <= innerWidth + 1,
            broken: [...document.images].filter((im) => im.complete && !im.naturalWidth).length,
          }
        })
        const tag = `${name} ${hash || 'đầu trang'}`
        ok(`${tag}: không tràn, không cắt, thẻ đang xem nằm gọn`, m.x <= 0 && m.cut <= 0 && m.seen && !m.broken && (!m.id || m.id === m.active), JSON.stringify(m))
        await p.context().close()
      }),
    ),
    4,
  )

  const p = await open([1440, 900])
  const colors = new Set()
  for (const id of ['van-lang', 'ly-bi', 'nha-ho-1400', 'hoi-an', 'can-vuong-1885', 'doi-moi-1986']) {
    await p.evaluate((x) => (location.hash = `sk=${x}`), id)
    await p.waitForTimeout(1500)
    colors.add(await p.evaluate(() => getComputedStyle(document.querySelector('.doi-mau')).getPropertyValue('--color-nhan')))
  }
  ok('sáu thời kỳ sáu màu', colors.size === 6, [...colors].join(' '))
  for (let g = 1; g <= 12; g++) {
    await p.getByRole('radio', { name: `Lớp ${g}`, exact: true }).check({ force: true })
    await p.waitForTimeout(250)
    const lit = await p.locator('[data-dimmed=false]').count()
    const want = events.filter((e) => e.curriculumLinks.some((l) => l.grade === g)).length
    ok(`lớp ${g}`, lit === want && lit > 0, `${lit} mốc`)
  }
  await p.getByRole('radio', { name: 'Tất cả các lớp' }).check({ force: true })
  await p.locator('[data-event="doi-moi-1986"] h3 button').click()
  await p.getByRole('button', { name: 'Sổ tay' }).click()
  await p.getByTestId('notebook').waitFor()
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${OUT}/so-tay.png` })
  await p.keyboard.press('Escape')
  ok('Esc đóng Sổ tay trước', !(await p.getByTestId('notebook').count()) && (await p.locator('canvas').count()) === 1)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  ok('Esc về dòng thời gian', (await p.locator('canvas').count()) === 0)
}
await browser.close()
console.log(bad ? `${bad} mục hỏng` : 'Tất cả đạt')
process.exitCode = bad ? 1 : 0
