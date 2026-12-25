import type * as THREE from 'three'
import type { Kit } from '../kit'
import type { Cue } from '../sound'
import type { Look, Npc, WorldSpec, XZ } from '../types'
import type { LoadKind } from './carry'
import type { RowKind } from './rowing'
import type { Work } from './work'

/** Lớp lớn học thêm phần của lớp nhỏ. */
export type V3 = [number, number, number]
/** Các con số của cảnh (thủy triều, khói bếp, chiếc nón...). Cảnh tự vẽ theo chúng, máy chỉ kéo số tới đích. */
export type Values = Record<string, number>

/** Vật và người của một hồi, để dữ liệu gọi bằng tên. */
export interface Stage {
  kit: Kit
  v: Values
  props: Record<string, THREE.Object3D>
  people: Map<string, THREE.Group>
  player: THREE.Group
}

export interface Cam { from: V3; look: V3 }

export interface Shot extends Cam {
  to?: V3
  lookTo?: V3
  seconds: number
  caption?: string
  /** Lời kể trong phim, có tên người nói. */
  line?: Line
  set?: Values
  sound?: Cue
  /** Dòng nhỏ dưới lời kể, để nói rõ chỗ nào là tưởng tượng. */
  note?: string
}

export interface Line {
  /** id nhân vật trong hồi, hoặc 'chim' cho Chim Lạc. */
  who: string
  text: string
  /** Lời của người có thật: ghi rõ sách nào chép. */
  source?: string
  /** Chỉ nói khi em từng chọn câu ấy: 'uoc=an'. '!uoc' là chưa chọn gì. */
  if?: string
  set?: Values
  cam?: Cam
}

export interface Panel {
  id?: string
  title: string
  set?: Values
}
/** Bấm theo đúng thứ tự. */
export interface OrderPanel extends Panel { kind: 'order'; items: { text: string; photo?: string }[]; value?: string }
/** Xếp từng thẻ vào đúng cột. */
export interface SortPanel extends Panel { kind: 'sort'; columns: string[]; items: { text: string; col: number }[]; after?: string }
export interface PickPanel extends Panel { kind: 'pick'; options: { text: string; photo?: string; right?: boolean; reply?: string }[] }
/** Thẻ sử liệu, câu hỏi mở, không chấm đúng sai. */
export interface CardPanel extends Panel { kind: 'card'; text: string; question?: string; source?: string }
export type AnyPanel = OrderPanel | SortPanel | PickPanel | CardPanel

/** `row`: người này chèo; mái chèo tự khua đúng bên theo hướng rẽ của thuyền. */
export interface Seat { on: string; seat: V3; rot?: number; kneel?: boolean; row?: RowKind }

/** Vật hoặc người chạm vào cho vui, không bắt buộc. Lời hiện thành một câu ngắn. */
export interface Thing { at: string | XZ; label: string; action: string; line: Line; sound?: Cue; set?: Values }

export interface Spot {
  at: XZ
  label: string
  /** Chữ trên nút khi tới nơi. */
  action: string
  line?: Line
  set?: Values
  /** Món phải mang tới đây, lấy ở `home`. */
  load?: LoadKind
  /** Tên món, nếu khác tên mặc định. */
  item?: string
  /** Việc tay chân phải làm ở đây sau khi đặt đồ. */
  work?: Work
  /** Đặt xong thì món đồ không nằm lại (bát nước đã bưng lên bàn). */
  gone?: boolean
  /** Chỗ đứng làm, khi phải đứng đúng một phía (mặt trống, đầu cọc). */
  stand?: { at: XZ; rot: number; aim?: XZ }
}

interface Base {
  /** Bỏ qua cả bước khi điều kiện không đúng, viết như ở `Line.if`. */
  if?: string
  /** Người chạy theo sau em từ bước này; null là thôi theo. */
  follow?: string | null
  /** Đi tới người này (hoặc chỗ này) rồi mới bắt đầu. */
  at?: string | XZ
  /** Chữ trên nút khi đi tới một chỗ. */
  atLabel?: string
  set?: Values
  /** Giây để các con số trượt tới đích. */
  tween?: number
  cam?: Cam
  /** Đưa người vào chỗ khác ngay lập tức. 'em' là người chơi. */
  put?: Record<string, { at: XZ; rot?: number }>
  /** Tự đi bộ tới chỗ khác. */
  go?: Record<string, XZ>
  show?: string[]
  hide?: string[]
  board?: Record<string, Seat | null>
  yaw?: number
  sound?: Cue
}

/** Lính canh đi qua đi lại, vệt sáng trên đất là chỗ người ấy nhìn thấy. */
export interface Watcher { id: string; walk: [XZ, XZ]; pace: number; reach: number; /** Nửa góc nhìn, radian. */ half: number }

export interface Option { /** Tên để nhớ, khi bước có `key`. */ id?: string; text: string; right?: boolean; reply: Line; look?: Cam; film?: Shot[] }

export type Step = Base &
  (
    | { kind: 'film'; shots: Shot[] }
    | { kind: 'talk'; lines: Line[] }
    | { kind: 'choose'; question: string; options: Option[]; /** Nhớ câu em chọn dưới tên này. */ key?: string }
    | {
        /** Đi tới vài chỗ, có thể gánh đồ từ `home` tới đó. */
        kind: 'errand'
        goal: string
        /** Nơi để đồ. Có `home` thì làm lần lượt theo thứ tự `spots`; `leave` là lời nhắc khi đặt đồ giữa đường. */
        home?: { at: XZ; label: string; leave?: Line }
        /** Người khiêng cùng món hai người, xong thì đi tới `then`. */
        helper?: { id: string; then: XZ }
        spots: Spot[]
        /** Đi tìm: tới đúng chỗ thứ mấy thì xong, các chỗ khác chỉ nghe gợi ý. */
        find?: number
      }
    | {
        /** Lẻn qua lính canh, từ chỗ nấp này sang chỗ nấp kia rồi tới `to`. */
        kind: 'sneak'
        goal: string
        to: XZ
        label: string
        action: string
        covers: { at: XZ; r: number }[]
        watchers: Watcher[]
        seen: Line
        /** Tiếng kêu quanh đây (ếch), im bặt khi lính canh còn cách em chừng này mét. */
        call?: { cue: Cue; near: number; on: string; off: string }
      }
    | {
        /** Tự lái thuyền tới từng chỗ, làm lần lượt. */
        kind: 'row'
        goal: string
        boat: string
        from: XZ
        rot: number
        /** Giới hạn trên sông: x và z nhỏ nhất, lớn nhất. */
        area: { x: [number, number]; z: [number, number] }
        rocks?: { x: number; z: number; r: number }[]
        spots: Spot[]
      }
    | {
        /** Làm tại chỗ, không phải đi: phất nón, nện cọc, đánh trống. */
        kind: 'work'
        goal: string
        /** Người làm, nếu không phải em. */
        who?: string
        work: Work
        /** Chỗ nhát rơi xuống. */
        aim?: V3
      }
    | {
        /** Lái thuyền xuôi về -z. */
        kind: 'steer'
        goal: string
        boat: string
        from: XZ
        toZ: number
        half: number
        speed: number
        /** Đá ngầm: chỉ hiện khi sào chạm tới gần. */
        rocks?: { x: number; z: number; r: number }[]
        bump?: Line
        /** Thuyền địch đuổi theo, giữ khoảng cách trong [gần, xa]. */
        chase?: { by: string; gap: number; near: number; far: number; tooNear: Line; tooFar: Line }
        /** Lối nước sâu có phao rơm, chệch ra ngoài thì chậm lại. */
        lane?: { x: (z: number) => number; half: number; off: Line }
        limit?: number
        late?: Line
      }
    | { kind: 'rhythm'; goal: string; word: string; need: number; period: number; value: string; miss: Line; /** Những người cùng kéo dây theo nhịp. */ pull?: string[] }
    | {
        /** Canh đúng lúc. `value` chạy từ 1 về 0. */
        kind: 'watch'
        goal: string
        action: string
        value: string
        seconds: number
        /** Đúng khi giá trị nằm trong khoảng này. */
        window: [number, number]
        signs: { text: string; below: number }[]
        early: Line
        late: Line
      }
    | {
        /** Phất cờ chuyển lệnh: tốp nào có dấu thì phất về phía ấy. */
        kind: 'signal'
        goal: string
        /** 0 trái, 1 giữa, 2 phải. */
        order: number[]
        /** Chỗ hiện dấu của ba tốp. */
        marks: [V3, V3, V3]
        /** Phất đúng tốp thứ i thì `<value>i` chạy tới 1. */
        value: string
        miss: Line
      }
    | { kind: 'panel'; panel: AnyPanel }
  )
export type StepOf<K extends Step['kind']> = Extract<Step, { kind: K }>

export interface Person extends Omit<Npc, 'lines' | 'ask'> { look: Look; hidden?: boolean }

export type LonLat = [lon: number, lat: number]

/** Lược đồ một vùng, dùng chung cho cả truyện. */
export interface StoryMap {
  lon: [number, number]
  lat: [number, number]
  land: LonLat[]
  islands: LonLat[][]
  rivers: LonLat[][]
  places: Record<string, { at: LonLat; label: string; above?: boolean; dx?: number }>
}
export interface BriefMap { here: string; caption: string; routes?: LonLat[][] }

/** Tóm tắt trước khi vào hồi, viết cho người chưa biết gì. Mỗi đoạn tối đa 28 từ, mỗi nghĩa từ tối đa 14 từ. */
export interface ChapterBrief {
  where: string
  /** Bối cảnh, hoặc chuyện vừa xảy ra ở hồi trước. */
  before: string
  now: string
  task: string
  /** `page` (0, 1, 2) khi từ không nằm sẵn trong câu của trang nào. */
  words: { word: string; means: string; page?: number }[]
  photo: string
  map?: BriefMap
}

/** Màn khép hồi. Mỗi câu tối đa 14 từ. */
export interface Closing {
  /** Việc vừa xong. */
  done: string
  /** Câu hỏi dẫn sang hồi sau. */
  ask: string
  /** Ảnh khác ảnh mở hồi, nếu cần. */
  photo?: string
}

export interface Chapter {
  id: string
  title: string
  when: string
  brief: ChapterBrief
  closing: Closing
  world: Pick<WorldSpec, 'style' | 'time' | 'timeTo' | 'weather' | 'ground' | 'terrain' | 'spawn' | 'bounds'>
  yaw?: number
  player: Look
  people: Person[]
  /** Giá trị ban đầu. */
  start: Values
  build(kit: Kit, three: typeof THREE, stage: Stage): (t: number, dt: number, v: Values) => void
  /** Chạy một lần sau khi đã có đủ người. */
  ready?(stage: Stage, three: typeof THREE): void
  steps: Step[]
  things?: Thing[]
}

export interface Story {
  eventId: string
  title: string
  role: string
  question: string
  map?: StoryMap
  chapters: Chapter[]
  review: AnyPanel[]
  /** Kết sau phần ôn bài. */
  ending: string
  /** Ảnh chụp từ cảnh, dùng cho thẻ, trò xếp và ôn bài. `the` là ảnh thẻ sự kiện. */
  photos: Record<string, Cam & { chapter: string; v: Values; hide?: string[]; show?: string[] }>
}
