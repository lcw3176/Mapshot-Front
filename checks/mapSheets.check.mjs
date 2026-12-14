// 도엽번호 계산 검증: npm run check (CI 에서도 돈다)
// tests/ 가 아니라 checks/ 에 둔 이유: vue-cli lint 가 tests/ 를 기본 대상으로 잡는데, .mjs 만 있으면 "No files matching" 으로 실패한다.
// 기대값은 「지형도 도식적용규정」 [별표] 색인도의 예시(36715, 367154, 36715098)와 그 규칙에서 나온다.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const src = readFileSync(new URL('../src/assets/js/mapSheets.js', import.meta.url), 'utf8')
const { sheetsAt, sheetsInBounds, boundsOfCorners } = await import('data:text/javascript,' + encodeURIComponent(src))

const m = (d, min, sec = 0) => d + min / 60 + sec / 3600

// 별표 1:50,000 예: 36°~37°, 127°~128° 칸의 15번(아래 줄 왼쪽에서 셋째) = 36715
assert.equal(sheetsAt(m(36, 10), m(127, 40)).s50k, '36715')
// 별표 1:25,000 예: 36715 의 오른쪽 아래 = 367154
assert.equal(sheetsAt(m(36, 3), m(127, 44)).s25k, '367154')
// 별표 1:5,000 예: 36715 의 맨 아랫줄 여덟째 = 36715098
assert.equal(sheetsAt(m(36, 0, 30), m(127, 30) + (7 * 90 + 45) / 3600).s5k, '36715098')
// 1:50,000 01번(북서 모서리)과 16번(남동 모서리)
assert.equal(sheetsAt(m(36, 59), m(127, 1)).s50k, '36701')
assert.equal(sheetsAt(m(36, 1), m(127, 59)).s50k, '36716')
// 1:5,000 001 과 100
assert.equal(sheetsAt(m(36, 14, 50), m(127, 30, 10)).s5k, '36715001')
assert.equal(sheetsAt(m(36, 0, 10), m(127, 44, 50)).s5k, '36715100')
// 경계값: 정확히 37.25° 는 37°15′~37°30′ 줄(위에서 셋째 줄, 09~12)이다. 소수 오차로 넷째 줄(13~16)이 되면 안 된다.
assert.equal(sheetsAt(37.25, 127.1).s50k, '37709')
// 경도 끝자리: 126.x → 6
assert.equal(sheetsAt(37.5665, 126.978).s50k.slice(0, 3), '376')

// 범위: 36°02′~04′, 127°32′~34′ 는 아래에서 둘째·셋째 줄(위에서 8·9번째 줄 = 07x·08x), 왼쪽 둘째·셋째 칸. 북서부터 정렬
const b = sheetsInBounds(m(36, 2), m(36, 4), m(127, 32), m(127, 34))
assert.deepEqual(b.s5k, ['36715072', '36715073', '36715082', '36715083'])
assert.deepEqual(b.s25k, ['367153'])
// 칸 경계에 딱 맞으면 바깥 칸을 세지 않는다
assert.deepEqual(sheetsInBounds(m(36, 0), m(36, 1, 30), m(127, 30), m(127, 31, 30)).s5k, ['36715091'])
// 잘못된 입력
assert.deepEqual(sheetsInBounds(NaN, 1, 2, 3), { s5k: [], s25k: [] })
assert.deepEqual(boundsOfCorners([[1, 2], [3, 4], [0, 5], [2, 1]]), { south: 0, north: 3, west: 1, east: 5 })

console.log('mapSheets: all checks passed')
