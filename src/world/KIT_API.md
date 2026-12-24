# Kit dựng cảnh (src/world/kit.ts, class Kit)

Mọi hàm đặt vật tự lấy độ cao mặt đất, trả về `THREE.Group` đã thêm vào cảnh (đổi position/rotation/scale sau được).
Mặc định rot = 0 là mặt trước hướng về +z. `s` là hệ số cỡ, mặc định 1. Hình khối ít mặt, đổ bóng; mức hình Đẹp tự làm mịn (refine.ts).

```ts
kit.theme: EraTheme                 // màu thời kỳ: nen, nhan, nhan2, phu, chu, giay
kit.height(x, z): number
kit.mat(color, opts?: { emissive?: string; opacity?: number }): THREE.Material   // có cache
kit.add(obj, x?, z?, y?): obj       // thêm vật tự làm; y là độ cao so với mặt đất
kit.box(w,h,d,color) / kit.cyl(rTop,rBottom,h,color,seg?) / kit.cone(r,h,color,seg?) : THREE.Mesh // gốc ở đáy, chưa thêm vào cảnh
kit.block(x, z, r)                  // vùng tròn không đi xuyên qua (nhà, cổng, tường của kit tự chặn)
kit.deck(x, z, w, d, y)             // mặt sàn đi được trên mặt nước, y tuyệt đối

// Thiên nhiên
kit.tree(x, z, { kind: 'broad'|'palm'|'bamboo'|'pine'|'banana', s })
kit.forest(kind, { x, z, w, d }, n, { s })          // rải ngẫu nhiên cố định, dùng instancing
kit.karst(x, z, { s })                              // núi đá vôi dựng đứng, cao khoảng 22 m
kit.range({ z, n, h, color, spread })               // dãy núi phông nền xa, z khoảng -90 tới -160
kit.rock(x, z, { s })
kit.field(x, z, w, d)                               // ruộng lúa có bờ
kit.path(points: XZ[], width, color?)               // đường đi

// Công trình
kit.house(x, z, { kind: 'stilt'|'thatch'|'tile'|'shop'|'french'|'block', rot, s })
kit.gate(x, z, { kind: 'citadel'|'three-arch'|'ngo-mon'|'village'|'van-mieu', rot, s })   // rộng 14–26 m, có lối đi giữa
kit.wall(from: XZ, to: XZ, { kind: 'earth'|'stone'|'bamboo'|'brick', h })
kit.tower(x, z, { kind: 'cham'|'pagoda'|'flag'|'watch'|'modern'|'crane', s })
kit.bridge(from: XZ, to: XZ, { width, kind: 'wood'|'covered'|'steel' })                 // đi được
kit.stall(x, z, { rot, color })                     // sạp chợ
kit.stele(x, z, { s, rot })                         // bia trên lưng rùa
kit.drum(x, z, { s })                               // trống đồng
kit.lantern(x, z, { h, color })                     // đèn lồng trên cột, phát sáng
kit.crates(x, z, n)

// Sông nước, chiến trận
kit.boat(x, z, { kind: 'sampan'|'longboat'|'junk'|'warship'|'steamer'|'cargo', rot, s, sail?: string, crew?: number })  // nổi trên mặt nước, tự bập bềnh
kit.stakes(x, z, { w, d, n, h })                    // cọc gỗ vót nhọn
kit.flag(x, z, { color, h, star?: boolean })        // cờ bay; star: sao vàng năm cánh (chỉ dùng cho cờ đỏ sao vàng)
kit.fire(x, z, { s, y }) / kit.smoke(x, z, { s, y })    // group.visible = false để tắt
kit.cannon(x, z, { rot }) / kit.truck(...) / kit.tank(...) / kit.plane(x, z, { y, rot, s }) / kit.bicycle(...)
kit.animal(x, z, { kind: 'elephant'|'horse'|'buffalo', rot, s, rider?: Look })

// Người
kit.person(x, z, look: Look, { rot, s, pose: 'stand'|'walk'|'cheer'|'fight'|'kneel' })
kit.crowd({ x, z, w, d }, n, look, { rot, pose, march?: XZ })   // instancing, tới 300 người; march: vận tốc m/s
```
