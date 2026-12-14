/**
 * 수치지도 도엽번호 계산(범위 공공자료 길잡이 패널용).
 *
 * 근거: 「지형도 도식적용규정」 [별표] 도엽코드 및 도곽의 크기(제5조제2항 관련)
 *   https://law.go.kr/LSW/flDownload.do?flSeq=87548299
 *   - 1:50,000 : 경위도 1° 칸을 15′씩 16등분. "하단 위도 두 자리 + 좌측 경도 끝자리" + 칸 번호(01~16).
 *                번호는 북서쪽(좌상단) 01 에서 오른쪽으로, 줄이 바뀌면 다음 줄 왼쪽부터. 예) 36715
 *   - 1:25,000 : 1:50,000 을 4등분, 코드 끝에 1~4 (좌상 1, 우상 2, 좌하 3, 우하 4). 예) 367154
 *   - 1:5,000  : 1:50,000 을 100등분(1′30″ 칸), 코드 끝에 001~100 (좌상단 001 에서 오른쪽으로). 예) 36715098
 *
 * 함정:
 *   - 도곽은 예전 Bessel 경위도 기준으로 그어졌고 지도 SDK 는 WGS84 경위도를 준다. 경계 근처(수 초 안, 추정)는
 *     한 칸 어긋날 수 있다. 패널에 "경계 근처면 옆 도엽도" 안내를 둔다.
 *   - 도엽번호는 도엽 색인이지 좌표가 아니다. 도곽의 경위도 값은 화면에 내지 않는다
 *     (국토지리정보원고시 제2026-5754호 제9조, mapshot-planning:decisions/2026-12-14-no-inquiry-coordinates.md).
 *   - 부동소수 경계(예: 37.25 가 37.2499999…)에서 칸이 밀리지 않게 초(second) 단위 정수로 바꿔 계산한다.
 */

const SEC_PER_DEG = 3600
const SHEET_50K = 15 * 60 // 15′
const SHEET_25K = 7.5 * 60 // 7′30″
const SHEET_5K = 1.5 * 60 // 1′30″

// 소수 오차를 없애려고 0.01초 단위로 반올림한 뒤 초로 쓴다.
function toSec (deg) {
  return Math.round(deg * SEC_PER_DEG * 100) / 100
}

function pad (n, width) {
  return String(n).padStart(width, '0')
}

/** 1:50,000 칸의 (남서 모서리 초 단위 위도·경도, 코드) */
function sheet50k (latSec, lngSec) {
  const latDeg = Math.floor(latSec / SEC_PER_DEG)
  const lngDeg = Math.floor(lngSec / SEC_PER_DEG)
  const rowFromBottom = Math.floor((latSec - latDeg * SEC_PER_DEG) / SHEET_50K) // 0..3
  const col = Math.floor((lngSec - lngDeg * SEC_PER_DEG) / SHEET_50K) // 0..3
  const rowFromTop = 3 - rowFromBottom
  const code = pad(latDeg, 2) + String(lngDeg % 10) + pad(rowFromTop * 4 + col + 1, 2)
  return {
    code,
    southSec: latDeg * SEC_PER_DEG + rowFromBottom * SHEET_50K,
    westSec: lngDeg * SEC_PER_DEG + col * SHEET_50K
  }
}

/** 한 지점이 속한 1:50,000 / 1:25,000 / 1:5,000 도엽번호 */
export function sheetsAt (lat, lng) {
  const latSec = toSec(lat)
  const lngSec = toSec(lng)
  const s = sheet50k(latSec, lngSec)
  const dLat = latSec - s.southSec // 0..900
  const dLng = lngSec - s.westSec

  const q = (dLat >= SHEET_25K ? 0 : 2) + (dLng >= SHEET_25K ? 1 : 0) + 1
  const row5k = 9 - Math.floor(dLat / SHEET_5K) // 위에서부터 0..9
  const col5k = Math.floor(dLng / SHEET_5K)
  return {
    s50k: s.code,
    s25k: s.code + q,
    s5k: s.code + pad(row5k * 10 + col5k + 1, 3)
  }
}

/**
 * 경위도 범위(남·북·서·동)에 걸치는 도엽번호. 북서쪽부터 줄 단위로 정렬한다.
 * @returns {{ s5k: string[], s25k: string[] }}
 */
export function sheetsInBounds (south, north, west, east) {
  const result = { s5k: [], s25k: [] }
  if (![south, north, west, east].every(Number.isFinite) || south > north || west > east) return result

  const sSec = toSec(south)
  const nSec = toSec(north)
  const wSec = toSec(west)
  const eSec = toSec(east)
  const seen5 = new Set()
  const seen25 = new Set()

  // 각 칸의 가운데를 찍어서 번호를 얻는다(경계 바로 위의 점이 옆 칸으로 세지는 것을 피함).
  const firstRow = Math.floor(sSec / SHEET_5K)
  const lastRow = Math.ceil(nSec / SHEET_5K) - 1
  const firstCol = Math.floor(wSec / SHEET_5K)
  const lastCol = Math.ceil(eSec / SHEET_5K) - 1
  for (let r = lastRow; r >= firstRow; r--) {
    for (let c = firstCol; c <= lastCol; c++) {
      const lat = (r + 0.5) * SHEET_5K / SEC_PER_DEG
      const lng = (c + 0.5) * SHEET_5K / SEC_PER_DEG
      const { s5k, s25k } = sheetsAt(lat, lng)
      if (!seen5.has(s5k)) { seen5.add(s5k); result.s5k.push(s5k) }
      if (!seen25.has(s25k)) { seen25.add(s25k); result.s25k.push(s25k) }
    }
  }
  return result
}

/** captureCorners 결과([[lat, lng] x4])를 남·북·서·동으로 */
export function boundsOfCorners (corners) {
  if (!Array.isArray(corners) || corners.length === 0) return null
  const lats = corners.map(c => c[0])
  const lngs = corners.map(c => c[1])
  return { south: Math.min(...lats), north: Math.max(...lats), west: Math.min(...lngs), east: Math.max(...lngs) }
}
