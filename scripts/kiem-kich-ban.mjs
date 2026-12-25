// Kiểm tra hình thức kịch bản: đủ mục, đủ hồi, câu thoại không quá dài.
// Dùng: node scripts/kiem-kich-ban.mjs [file hoặc id ...]   (không ghi gì thì kiểm tra tất cả)
import { readFileSync, readdirSync } from 'node:fs'

const root = 'docs/kich-ban'
const all = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) => readdirSync(`${root}/${d.name}`).filter((f) => f.endsWith('.md')).map((f) => `${root}/${d.name}/${f}`))
const args = process.argv.slice(2)
const files = args.length ? all.filter((f) => args.some((a) => f.endsWith(a.replaceAll('\\', '/').replace(/^.*kich-ban\//, '')) || f.endsWith(`/${a}.md`))) : all
if (!files.length) console.log('Không thấy file nào.')

const SECTIONS = ['1. Cần học được gì', '2. Tóm tắt', '3. Nhân vật', '4. Kịch bản', '5. Đoạn phim', '6. Ôn bài', '7. Thật và hư cấu', '8. Cho giáo viên', '9. Cho người dựng game', '10. Nguồn']
const CODES = ['ĐI', 'TÌM', 'MANG', 'LÀM', 'CHỌN', 'XẾP', 'CANH', 'LÁI', 'NHỊP', 'GHÉP', 'NGẮM']
const words = (s) => s.replace(/\([^)]*\)/g, ' ').match(/[\p{L}\p{N}]+/gu)?.length ?? 0

let bad = 0
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const errors = []
  for (const s of SECTIONS) if (!text.includes(`\n## ${s}`)) errors.push(`thiếu mục "${s}"`)
  const acts = text.split(/^### Hồi /m).slice(1).map((a) => a.split(/^## /m)[0])
  if (acts.length < 4 || acts.length > 6) errors.push(`có ${acts.length} hồi, cần 4–6`)
  if (!acts.some((a) => /\[TH\]/.test(a.split('\n')[0]))) errors.push('không có hồi [TH]')
  const speakers = new Set()
  let lines = 0
  acts.forEach((a, i) => {
    const n = `hồi ${i + 1}`
    if (!/\[(TH|THCS|THPT)\]/.test(a.split('\n')[0])) errors.push(`${n}: tên hồi thiếu mức lớp`)
    for (const k of ['Học được', 'Nơi chốn', 'Khung hình lớn', 'Diễn biến', 'Chuyển cảnh']) if (!a.includes(`**${k}`)) errors.push(`${n}: thiếu "${k}"`)
    const code = a.match(/\*\*Việc của em \(([^)]+)\)/)?.[1].split(/[,+ ]+/)
    if (!code?.every((c) => CODES.includes(c))) errors.push(`${n}: thiếu hoặc sai mã việc của em`)
    let bird = 0
    for (const [, who, say] of a.matchAll(/^> \*\*(.+?):\*\* (.+)$/gm)) {
      lines++
      if (who === 'Chim Lạc') bird++
      else speakers.add(who.replace(/ \(.*/, ''))
      const w = words(say)
      if (w > 14 && !say.includes('sử liệu:')) errors.push(`${n}: câu ${w} từ: ${say.slice(0, 70)}`)
    }
    if (bird > 2) errors.push(`${n}: Chim Lạc nói ${bird} câu, tối đa 2`)
  })
  if (lines < 45 || lines > 120) errors.push(`có ${lines} câu thoại, cần 45–120`)
  if (speakers.size < 9) errors.push(`mới ${speakers.size} nhân vật có lời`)
  if (/mở cõi/i.test(text.split('## 8.')[0])) errors.push('dùng chữ "mở cõi"')
  const links = (text.split('## 10.')[1]?.match(/\]\(https?:/g) ?? []).length
  if (links < 3) errors.push(`mới ${links} nguồn, cần ít nhất 3`)
  console.log(`${errors.length ? 'SỬA' : 'ĐẠT'} ${file}: ${acts.length} hồi, ${speakers.size} nhân vật có lời, ${lines} câu, ${links} nguồn`)
  for (const e of errors) console.log(`   - ${e}`)
  bad += errors.length
}
process.exitCode = bad ? 1 : 0
