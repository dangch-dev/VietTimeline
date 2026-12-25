// Chơi thử truyện nhiều hồi như học sinh: làm sai một lần, rồi làm đúng. Cần `npm run dev -- --port 5199`.
//   npm run truyen                 mọi hồi, bỏ qua phim
//   npm run truyen -- --phim       xem hết phim, chụp từng bước vào tests/screenshots/truyen
//   thêm --hoi=2 để chạy một phần; --may=dien-thoai để thử màn hình điện thoại; --hinh=nhe|dep chọn mức hình
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const URL = process.env.URL ?? 'http://localhost:5199/'
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1]
const film = process.argv.includes('--phim')
const id = arg('truyen') ?? 'bach-dang-1288'
const phone = arg('may') === 'dien-thoai'
const chapters = arg('hoi') ? [Number(arg('hoi')) - 1] : [0, 1, 2, 3, 4, 5]
const OUT = 'tests/screenshots/truyen'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
let bad = 0
const say = (ok, name, extra = '') => {
  if (!ok) bad++
  console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${name} ${extra}`)
}

async function start() {
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } })
  if (arg('hinh')) await ctx.addInitScript((q) => localStorage.setItem('viettimeline-hinh', q), arg('hinh'))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, 'lỗi trang', e.message))
  page.on('console', (m) => m.type() === 'error' && say(false, 'lỗi console', m.text()))
  await page.goto(`${URL}#muc=deep&sk=${id}`)
  await page.getByRole('button', { name: 'Bắt đầu' }).waitFor({ timeout: 25000 })
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  return page
}

const state = (page) => page.evaluate(() => {
  const d = window.__truyen?.debug()
  return d && { chapter: d.chapter, mode: d.mode, index: d.index, kind: d.step?.kind, line: d.line?.text, near: d.near, panel: d.step?.panel, step: JSON.parse(JSON.stringify(d.step ?? null)), gameT: d.gameT, gap: d.gap, boat: d.boat, working: d.working, busy: d.hud.busy, carrying: d.hud.carrying, alert: d.alert, hiding: d.hiding, memory: d.memory, target: d.target, progress: d.hud.progress, extra: d.extra, v: d.v, caption: d.caption, call: d.call }
})
const btn = (page, name) => page.getByRole('button', { name, exact: true })

async function panel(page, p, wrong = true) {
  if (p.kind === 'order') {
    if (wrong) await btn(page, p.items[1].text).click()
    for (const [i, x] of p.items.entries()) await page.locator('section button', { hasText: x.text }).nth(0).click({ timeout: 3000 }).catch((e) => { throw Error(`thẻ ${i}: ${e.message}`) })
  } else if (p.kind === 'pick') {
    if (wrong) await page.locator('section button', { hasText: p.options.find((o) => !o.right).text }).click()
    await page.locator('section button', { hasText: p.options.find((o) => o.right).text }).click()
  } else if (p.kind === 'sort') {
    for (const [i, x] of p.items.entries()) {
      await btn(page, x.text).click()
      const cols = page.locator('section button.border-dashed')
      if (wrong && i === 0) await cols.nth((x.col + 1) % p.columns.length).click()
      await cols.nth(x.col).click()
    }
  }
}

const words = (s) => s.match(/[\p{L}\p{N}]+/gu)?.length ?? 0

/** Màn tóm tắt: đủ chữ cần có, không quá dài, không tràn ngang; mở lại giữa chừng thì cảnh dừng. */
async function brief(page, n, snap) {
  await page.getByTestId('mo-hoi').waitFor({ timeout: 15000 })
  if (film) await page.waitForTimeout(700)
  await snap('mo-hoi')
  if (film) await page.waitForTimeout(1400)
  await snap('ten-hoi')
  await page.getByTestId('mo-hoi').click({ timeout: 1000 }).catch(() => {})
  const box = page.getByTestId('tom-tat')
  await box.getByRole('heading', { name: new RegExp(`^Hồi ${n + 1}\\.`) }).waitFor({ timeout: 15000 })
  const { brief: b, closing } = await page.evaluate(async ([x, k]) => { const c = (await import(`/src/world/stories/${x}.ts`)).story.chapters[k]; return JSON.parse(JSON.stringify({ brief: c.brief, closing: c.closing })) }, [id, n])
  for (const t of [closing.done, closing.ask]) if (words(t) > 14) throw Error(`câu khép hồi dài ${words(t)} từ: ${t}`)
  const seen = new Set()
  for (const [i, t] of [b.before, b.now, b.task].entries()) {
    if (words(t) > 28) throw Error(`tóm tắt dài ${words(t)} từ: ${t}`)
    await box.locator('p', { hasText: t }).waitFor({ timeout: 2000 })
    for (const w of await box.locator('dt').allTextContents()) seen.add(w.replace(/: $/, ''))
    if (await box.evaluate((e) => [...e.querySelectorAll('*')].some((x) => x.getBoundingClientRect().right > innerWidth + 1 && !x.closest('svg, .to-tranh, .trang-sach')))) throw Error('trang đọc tràn ngang')
    await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=tom-tat] img')].every((x) => x.complete && x.naturalWidth), null, { timeout: 8000 })
    if (film) await page.waitForTimeout(i === 1 ? 3000 : 900)
    await snap(`trang-${i + 1}`)
    if (i < 2) await btn(page, 'Đọc tiếp').click()
  }
  for (const w of b.words) {
    if (words(w.means) > 14) throw Error(`nghĩa từ "${w.word}" dài ${words(w.means)} từ`)
    if (!seen.has(w.word)) throw Error(`từ "${w.word}" không hiện ở trang nào`)
  }
  await btn(page, 'Trang trước').click()
  await box.getByText(/Trang 2\/3/).waitFor()
  await btn(page, 'Vào chơi').click()
  await page.waitForFunction((k) => window.__truyen?.debug().chapter === k, n)
  if (phone) {
    await page.getByRole('button', { name: /^Hồi \d\/\d/ }).click()
    await btn(page, 'Xem tóm tắt hồi này').click()
  } else await btn(page, 'Tóm tắt').click()
  await btn(page, 'Chơi tiếp').waitFor()
  await btn(page, 'Chơi tiếp').click()
}

/** Màn khép hồi: đủ tranh, rồi sang đúng hồi sau hoặc phần ôn bài. */
async function closing(page, n, snap) {
  const box = page.getByTestId('khep-hoi')
  await box.waitFor({ timeout: 8000 })
  if ((await box.locator('li img').count()) !== n + 1) throw Error('bộ tranh sai số tờ')
  if (film) await page.waitForTimeout(2800)
  await snap('khep-hoi')
  await btn(page, n === 5 ? 'Vào ôn bài' : `Sang hồi ${n + 2}`).click()
  if (n < 5) await page.getByTestId('mo-hoi').waitFor({ timeout: 5000 })
}

async function chapter(n) {
  const page = await start()
  const tag = `${phone ? "điện thoại" : "máy tính"} hồi ${n + 1}`
  const t0 = Date.now()
  let shot = 0
  const snap = async (name) => film && page.screenshot({ path: `${OUT}/${phone ? 'dt-' : ''}h${n + 1}-${String(++shot).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 80 })
  const failed = new Set()
  let last = ''
  try {
    if (n > 0) {
      await page.getByRole('button', { name: /^Hồi 1\/\d/ }).click()
      await page.getByRole('navigation', { name: 'Các hồi' }).getByRole('button').nth(n).click()
    }
    await brief(page, n, snap)
    await page.waitForFunction((k) => window.__truyen?.debug().chapter === k, n)
    let stuck = Date.now()
    while (true) {
      const s = await state(page)
      if (!s || s.mode === 'done' || s.chapter !== n) break
      const key = `${s.index}|${s.mode}|${s.line ?? ''}|${s.caption}|${s.working}|${s.carrying ?? ''}|${s.kind === 'signal' ? s.call : s.kind === 'row' ? s.progress : s.kind === 'sneak' ? s.target : ''}`
      if (key !== last) {
        last = key
        stuck = Date.now()
        if (film) {
          await page.waitForTimeout(s.mode === 'film' ? 2200 : 1500)
          await snap(`${s.index}-${s.mode}-${s.kind}`)
        }
      }
      if (Date.now() - stuck > 40000) throw Error(`đứng ở bước ${key}`)
      if (s.mode === 'film') {
        if (!film) await btn(page, 'Bỏ qua').click({ timeout: 800 }).catch(() => {})
        else await page.waitForTimeout(250)
      } else if (s.mode === 'talk' || s.mode === 'reply') await btn(page, 'Nghe tiếp').click({ timeout: 800 }).catch(() => {})
      else if (s.mode === 'game' && s.kind === 'signal') {
        // Lần đầu phất nhầm hướng, rồi phất đúng.
        const sides = ['Trái', 'Giữa', 'Phải']
        const wrong = !failed.has('co')
        failed.add('co')
        await btn(page, sides[wrong ? (s.call + 1) % 3 : s.call]).click({ timeout: 800 }).catch(() => {})
        await page.waitForTimeout(500)
        if (wrong && (await state(page)).call !== s.call) throw Error('phất nhầm hướng mà vẫn qua')
      } else if (s.mode === 'game' && s.working) {
        // Việc tay chân: giữ nút tròn rồi thả, như người chơi. Nhát đầu thả sớm để thử nhát nhẹ.
        const b = await page.locator('button.vong-tron').boundingBox({ timeout: 800 }).catch(() => null)
        if (!b) continue
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
        await page.mouse.down()
        await page.waitForTimeout(failed.has(`nhe-${s.index}`) ? 720 : 120)
        failed.add(`nhe-${s.index}`)
        await page.mouse.up()
        await page.waitForTimeout(320)
      } else if (s.mode === 'game' && s.busy) await page.waitForTimeout(80)
      else if (s.carrying && !failed.has('dat')) {
        // Đặt xuống giữa đường rồi nhấc lại.
        failed.add('dat')
        await page.waitForTimeout(500)
        await btn(page, 'Đặt xuống').click({ timeout: 800 }).catch(() => {})
        await page.waitForFunction(() => { const d = window.__truyen.debug(); return !d.hud.busy && !d.hud.carrying }, null, { timeout: 5000 })
      } else if (s.extra && !failed.has(s.extra)) {
        failed.add(s.extra)
        await btn(page, s.extra).click({ timeout: 800 }).catch(() => {})
      } else if (s.mode === 'game' && s.kind === 'sneak') {
        if (!failed.has('len')) {
          // Lần đầu cứ đứng giữa vệt đuốc, để thử lúc bị thấy.
          failed.add('len')
          await page.evaluate(() => new Promise((done) => {
            const e = window.__truyen
            const g = e.debug().guards[0]
            const t0 = Date.now()
            const tick = () => {
              const d = e.debug()
              if (d.note || Date.now() - t0 > 9000) return done()
              const w = d.guards[0]
              e.player.position.set(w.x + (w.dir || 1) * 2.5, e.player.position.y, w.z)
              requestAnimationFrame(tick)
            }
            if (g) tick()
            else done()
          }))
          const d = await state(page)
          if (d.kind !== 'sneak') throw Error('bị thấy mà vẫn qua')
        } else if (s.hiding || s.target !== 'chỗ nấp kế tiếp' || !failed.has(`di-${s.target}`)) {
          // Đợi người canh ở quãng trước mặt đi ra xa rồi mới chạy.
          await page.waitForFunction(() => {
            const d = window.__truyen.debug()
            if (d.step.kind !== 'sneak') return true
            const g = d.guards.filter((x) => x.z < d.player[2] + 1).sort((a, b) => b.z - a.z)[0]
            return !g || (Math.abs(g.x) > 2 && Math.sign(g.x) === g.dir) || d.mode !== 'game'
          }, null, { timeout: 20000 })
          await page.locator('button.bg-nhan').first().click({ timeout: 800 }).catch(() => {})
          const z = s.target
          await page.waitForFunction((k) => { const d = window.__truyen.debug(); return d.step.kind !== 'sneak' || d.hiding || d.target !== k }, z, { timeout: 6000 }).catch(() => {})
          await page.waitForTimeout(700)
        }
      } else if (s.kind === 'row' && s.mode === 'game') {
        if (!failed.has('row')) {
          // Tự lái một đoạn bằng phím: bấm trái thì mũi quay sang trái.
          failed.add('row')
          const turn = () => page.evaluate(() => window.__truyen.stage.props.thuyen.rotation.y)
          const a = await turn()
          await page.keyboard.down('KeyA')
          await page.keyboard.down('KeyW')
          await page.waitForTimeout(700)
          await snap('tu-lai')
          await page.keyboard.up('KeyA')
          await page.keyboard.up('KeyW')
          if ((await turn()) <= a) throw Error('bấm trái mà thuyền không rẽ trái')
        }
        await page.locator('button.bg-nhan').first().click({ timeout: 800 }).catch(() => {})
        await page.waitForTimeout(250)
      } else if (s.mode === 'walk' || (s.mode === 'game' && s.kind === 'errand')) {
        await page.locator('button.bg-nhan').first().click({ timeout: 800 }).catch(() => {})
        await page.waitForTimeout(120)
      } else if (s.mode === 'choose') {
        const w = s.step.options.findIndex((o, i) => !o.right && !failed.has(`${s.index}-${i}`))
        const pick = w >= 0 ? w : s.step.options.findIndex((o) => o.right)
        failed.add(`${s.index}-${pick}`)
        await btn(page, s.step.options[pick].text).click()
      } else if (s.mode === 'panel') {
        await panel(page, s.panel)
        await btn(page, 'Đi tiếp').click()
      } else if (s.kind === 'steer') {
        // Lái ngay trong trang để kịp phản xạ.
        await page.evaluate(() => new Promise((done) => {
          const e = window.__truyen
          const st = e.debug().step
          const hold = (k, on) => e.press(k, on)
          const tick = () => {
            const d = e.debug()
            if (d.step !== st || d.mode !== 'game') return done()
            const [x, , z] = d.boat
            let want = 0
            if (st.lane) want = st.lane.x(z - 6)
            const rock = (st.rocks ?? []).find((r) => r.z < z + 1 && r.z > z - 16)
            if (rock && !window.__dam) { want = rock.x; if (z - rock.z < 3.2) window.__dam = true }
            else if (rock) want = rock.x > 0 ? rock.x - 6 : rock.x + 6
            const sign = st.chase ? -1 : 1
            for (const k of ['left', 'right', 'up', 'down']) hold(k, false)
            if (Math.abs(want - x) > 0.7) hold((want - x) * sign > 0 ? 'right' : 'left', true)
            if (st.chase) hold(d.gap < 20 ? 'up' : d.gap > 28 ? 'down' : 'up', true)
            requestAnimationFrame(tick)
          }
          tick()
        }))
      } else if (s.kind === 'rhythm') {
        await page.evaluate(() => new Promise((done) => {
          const e = window.__truyen
          const st = e.debug().step
          let hit = 0, missed = false
          const tick = () => {
            const d = e.debug()
            if (d.step !== st) return done()
            const n = Math.floor(d.gameT / st.period), frac = d.gameT / st.period - n
            if (!missed && frac > 0.45 && n > 0) { missed = true; hit = n + 1; e.act() }
            if (frac > 0.93 && n + 1 > hit) { hit = n + 1; e.act() }
            requestAnimationFrame(tick)
          }
          tick()
        }))
      } else if (s.kind === 'watch') {
        if (!failed.has('watch')) {
          failed.add('watch')
          await btn(page, s.step.action).click()
        } else {
          await page.waitForFunction(() => { const v = window.__truyen.debug().v.trieu; return v < 0.5 && v > 0.37 }, null, { timeout: 30000 })
          await snap('watch-dung')
          await btn(page, s.step.action).click()
        }
      }
    }
    await closing(page, n, snap)
    if (n === 0 || n === 3) {
      const m = await page.evaluate((x) => JSON.parse(localStorage.getItem(`viettimeline-nho-${x}`) ?? '{}'), id)
      if (!m[n ? 'uoc' : 'dan']) throw Error('không nhớ câu em chọn')
    }
    say(true, tag, `${Math.round((Date.now() - t0) / 1000)}s`)
    if (n === 5) await review(page)
  } catch (e) {
    await page.screenshot({ path: `${OUT}/ket-${n + 1}.png` })
    say(false, tag, `${last} :: ${e.message.split('\n')[0]}`)
  }
  await page.context().close()
}

async function review(page) {
  const { review: list } = await page.evaluate(async (x) => (await import(`/src/world/stories/${x}.ts`)).story, id).then((s) => JSON.parse(JSON.stringify({ review: s.review })))
  for (const [i, p] of list.entries()) {
    await page.getByText(`Ôn bài ${i + 1}/${list.length}`).waitFor({ timeout: 8000 })
    await panel(page, p)
    if (film) await page.screenshot({ path: `${OUT}/${phone ? 'dt-' : ''}on-${i + 1}.jpg`, type: 'jpeg', quality: 80 })
    await btn(page, 'Đi tiếp').click()
  }
  await btn(page, 'Chơi lại').waitFor({ timeout: 5000 })
  if (film) await page.screenshot({ path: `${OUT}/ket-thuc.jpg`, type: 'jpeg', quality: 80 })
  say(true, 'ôn bài và màn kết', `${list.length} câu`)
}

const jobs = chapters.map((c) => () => chapter(c))
await Promise.all(Array.from({ length: 5 }, async () => { while (jobs.length) await jobs.shift()() }))
await browser.close()
console.log(bad ? `${bad} mục hỏng` : 'Tất cả đạt')
process.exitCode = bad ? 1 : 0
