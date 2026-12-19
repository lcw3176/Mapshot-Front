// 지도 장소 검색의 판단 부분(화면·카카오 SDK 와 떼어 낸 순수 함수). node 로 테스트한다.
// 기획: mapshot-planning plans/2026-12-map-address-search/README.md
//
// 함정
// - 키워드 검색(ps.keywordSearch)과 주소 검색(geocoder.addressSearch)은 비동기 두 요청이라 응답 순서가 정해져 있지 않다.
//   "둘 다 0건" 알림은 두 응답이 다 온 뒤에야 판단할 수 있다.
// - 키워드 결과 페이지를 넘기면 같은 콜백으로 키워드 응답만 다시 온다. 이때는 주소 응답을 기다리면 안 되고(영영 안 온다),
//   알림·GA4 도 다시 내지 않는다. `newSearch()` 의 상태가 '첫 키워드 응답을 받았나'를 기억한다.
// - 좌표(위경도)는 화면·URL·GA4 어디에도 숫자로 내지 않는다(보안고시 제9조). 여기서 다루는 lat/lng 는 지도 이동과 범위 잡기에만 쓴다.

const MAX_ADDRESS = 3

/**
 * 카카오 주소 검색(addressSearch) 결과 → 목록 항목. 좌표를 못 읽는 것은 건너뛰고 최대 3건.
 * 항목: { text: 화면에 보일 주소, sub: 보조 주소(지번/도로명 중 text 가 아닌 쪽, 없으면 ''), lat, lng }
 */
export function addressItems (docs) {
  if (!Array.isArray(docs)) return []
  const out = []
  for (const d of docs) {
    if (!d) continue
    const lat = Number(d.y)
    const lng = Number(d.x)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const road = d.road_address && d.road_address.address_name
    const jibun = d.address && d.address.address_name
    const main = d.address_type && String(d.address_type).startsWith('ROAD')
      ? (road || d.address_name)
      : (jibun || d.address_name)
    if (!main) continue
    const other = main === road ? jibun : road
    out.push({ text: String(main), sub: other && other !== main ? String(other) : '', lat, lng })
    if (out.length >= MAX_ADDRESS) break
  }
  return out
}

/** GA4 place_search 의 result 값. 검색어·주소·좌표는 싣지 않는다 */
export function resultKind (keywordCount, addressCount) {
  const k = keywordCount > 0
  const a = addressCount > 0
  if (k && a) return 'both'
  if (k) return 'keyword'
  if (a) return 'address'
  return 'none'
}

/**
 * 새 검색 한 번의 상태. 응답이 오는 순서와 상관없이 같은 결과를 낸다.
 *  - keyword(status, count): 키워드 응답. 첫 응답이면 처음 검색, 그 뒤는 페이지 넘김.
 *  - address(count): 주소 응답(실패는 0건으로 넘긴다). 한 번만 온다.
 * 돌려주는 값 { first, alert, done, kind }
 *  - first: 키워드 응답이 처음인가(false 면 페이지 넘김이라 목록만 다시 그린다)
 *  - alert: null | 'error' | 'none'. 'error' 는 키워드 오류 응답에서 바로, 'none' 은 두 응답이 다 온 뒤 둘 다 0건일 때
 *  - done: 이 호출로 두 응답이 다 모였나(그때 GA4 를 한 번 낸다)
 *  - kind: done 일 때 resultKind
 */
export function newSearch () {
  let kStatus = null
  let kCount = 0
  let aCount = null
  let reported = false

  function settle (first) {
    const ready = kStatus !== null && aCount !== null
    if (!ready || reported) return { first, alert: null, done: false, kind: null }
    reported = true
    const kind = resultKind(kCount, aCount)
    return { first, alert: kind === 'none' && kStatus !== 'ERROR' ? 'none' : null, done: true, kind }
  }

  return {
    keyword (status, count) {
      if (kStatus !== null) {
        // 페이지 넘김: 주소 응답이나 알림과 상관없다
        return { first: false, alert: status === 'ERROR' ? 'error' : null, done: false, kind: null }
      }
      kStatus = status
      kCount = status === 'OK' ? count : 0
      const r = settle(true)
      if (status === 'ERROR') r.alert = 'error'
      return r
    },
    address (count) {
      if (aCount !== null) return { first: false, alert: null, done: false, kind: null }
      aCount = count > 0 ? count : 0
      return settle(kStatus === null)
    }
  }
}
