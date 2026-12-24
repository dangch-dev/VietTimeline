// Xuất nội dung và lời nhân vật thành phiếu để giáo viên duyệt mà không cần mở code.
import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const root = new URL('../', import.meta.url)
const eras = JSON.parse(readFileSync(new URL('src/content/eras.json', root)))
const events = eras.flatMap((e) => JSON.parse(readFileSync(new URL(`src/content/events/${e.id}.json`, root))))
const title = (id) => events.find((e) => e.id === id)?.title ?? id

// Lời nhân vật nằm trong file dựng cảnh, nên gói lại rồi đọc.
const scenes = new Map()
for (const era of eras) {
  const out = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false, lib: { entry: `src/world/scenes/${era.id}.ts`, formats: ['es'] }, rollupOptions: { external: ['three'] } } })
  const code = out[0].output[0].code.replace(/from\s*["']three["']/g, `from "${import.meta.resolve('three')}"`)
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
  for (const s of mod.scenes) scenes.set(s.eventId, s)
}

const kinds = { direct: 'trực tiếp', indirect: 'gián tiếp', suggested: 'gợi ý của dự án' }
const out = ['# Phiếu duyệt nội dung VietTimeline', '', 'Với mỗi mốc, xin đánh dấu **Đúng** hoặc ghi chỗ cần sửa. Lớp và số bài cần đối chiếu với sách in 2026. Lời nhân vật là do dự án viết, không phải trích sử liệu.', '']
for (const era of eras) {
  out.push(`# ${era.title} (${era.span})`, '')
  for (const e of events.filter((x) => x.eraId === era.id)) {
    out.push(`## ${e.yearDisplay}: ${e.title}`, '', `**Câu dẫn:** ${e.hook}`, '')
    for (const [k, n] of [['context', 'Bối cảnh'], ['course', 'Diễn biến'], ['result', 'Kết quả'], ['meaning', 'Ý nghĩa']]) out.push(`**${n}:** ${e.detail[k]}`, '')
    for (const c of e.causes) out.push(`**Nối từ “${title(c.eventId)}”:** ${c.label}`, '')
    const s = scenes.get(e.id)
    if (s) {
      out.push('**Lời nhân vật trong cảnh:**', '')
      for (const n of s.npcs) {
        out.push(`- ${n.name}: ${n.lines.join(' ')}`)
        if (n.ask) out.push(`  - Hỏi: ${n.ask.question} ${n.ask.options.map((o) => `[${o.text}] ${o.reply}`).join(' ')}`)
      }
      out.push(`- Đoạn phim: ${s.finale.title}. ${s.finale.line}`, '')
    }
    out.push('| Lớp | Bài | Chủ đề | Mức nhắc | Đúng? |', '| :-- | :-- | :-- | :-- | :-- |')
    for (const l of e.curriculumLinks) out.push(`| ${l.grade} | ${l.lesson ?? 'chưa rõ'} | ${l.topic} | ${kinds[l.mention]} | |`)
    out.push('', ...e.sources.map((x) => `- [${x.title}](${x.url})`), '', '☐ Đúng  ☐ Cần sửa: ', '')
  }
}
writeFileSync(new URL('docs/PHIEU_DUYET_NOI_DUNG.md', root), out.join('\n'))
console.log(`Đã ghi docs/PHIEU_DUYET_NOI_DUNG.md: ${events.length} mốc, ${scenes.size} cảnh`)
