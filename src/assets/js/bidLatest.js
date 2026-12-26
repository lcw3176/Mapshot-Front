// 입찰 목록에서 같은 공고를 하나로 묶는다. /bids/feed.xml(functions)과 /bids 화면(BidsView)이 같이 쓴다.
// 이 파일은 `@/` 같은 별칭이나 브라우저 API 에 기대지 않는 순수 함수라 Pages 함수(wrangler 번들)도 상대 경로로 가져다 쓴다.
// 기획: mapshot-planning plans/2026-12-delivery-channels/README.md, plans/2026-12-bid-deadline 옆의 '/bids 중복' 기록
//
// 왜 필요한가: 변경공고·재공고는 차수(bidOrd)만 올려 새 행으로 저장된다(운영 /news/bids 에서 001 변경공고 확인).
// 그대로 피드에 내면 같은 공고가 두 번 나가 슬랙 구독자에게 알림이 두 번 간다(2026-12-20 운영 피드 20건 중 2쌍).
// 같은 용역이 공고번호가 달라 재공고로 다시 올라오는 경우도 있어, API 의 브리핑 꼭지(Mapshot-API:NaraBidQueryService.forBrief)와
// 같은 방식(공고명에서 '재공고'·'변경'·'긴급' 같은 표시와 괄호 기호·공백을 지운 문자열)으로 묶는다.
// 다른 점 하나: 수요기관(없으면 공고기관)을 키에 넣는다. '도시관리계획(재정비) 수립 용역' 처럼 지역명이 없는 흔한 공고명이
// 서로 다른 기관끼리 한 키로 합쳐지지 않게. 피드는 '새 공고 1건 = 항목 1개'를 약속하는 알림이라
// 공고가 빠지는 것이 중복보다 나쁘다. 그래서 브리핑보다 보수적으로 묶는다.
// 묶음에서는 noticeAt 이 가장 늦은 행이 그 공고의 현재 모습이다. 그 행이 취소공고면 묶음 전체를 뺀다
// (취소된 공고를 '마감 전'으로 알리지 않는다).
// /bids 화면에서는 낙찰·유찰 결과가 붙은 행을 이 함수에 넣지 않는다(기록이라 남긴다: 12/14 유찰 행 + 새로 나온 마감 전 행이 둘 다 보여야 한다).

// 괄호 안을 통째로 지우면 안 된다. '신속통합기획 대상지(천호동 …)'과 '(대조동 …)' 처럼 장소가 괄호 안에만 있는 다른 공고가
// 하나로 합쳐져 화면과 피드에서 빠진다(2026-12-26 마감 전 14건 중 6건). 공고 방식을 적은 낱말과 괄호 기호만 지운다.
// Mapshot-API:NaraBidQueryService 의 DEDUP_STRIP 과 같게 둔다.
const STRIP = /협상에\s*의한\s*계약|협상|긴급|재공고|재입찰|변경|P\.?Q\.?(\s*후\s*가격입찰)?|[\s()[\],._]/g

export function dedupKey (b) {
  const name = String(b.title || '').replace(STRIP, '')
  // 공고명이 비면 묶지 않는다(서로 다른 공고가 한 묶음이 되는 것보다 중복이 낫다)
  if (!name) return `${b.bidNo}-${b.bidOrd}`
  const org = String(b.demandOrg || b.noticeOrg || '').replace(/\s/g, '')
  return `${org}|${name}`
}

/** 최신 공고 하나씩. noticeAt 이 같으면 차수가 높은 것이 이긴다. 취소공고가 최신이면 묶음 제외 */
export function latestBids (list) {
  const sorted = list.slice().sort((a, b) =>
    String(b.noticeAt || '').localeCompare(String(a.noticeAt || '')) ||
    String(b.bidOrd || '').localeCompare(String(a.bidOrd || '')))
  const seen = new Set()
  const out = []
  for (const b of sorted) {
    const key = dedupKey(b)
    // 같은 공고번호는 차수를 올리며 이름을 고쳐도 같은 공고다
    const no = `no:${b.bidNo}`
    const dup = seen.has(key) || seen.has(no)
    seen.add(key).add(no)
    if (dup) continue
    // '취소공고' 와 똑같은지가 아니라 '취소' 가 들어 있는지로 본다(나라장터 공고 종류 이름이 늘 같다는 보장이 없다)
    if (String(b.kind || '').includes('취소')) continue
    out.push(b)
  }
  return out
}

/**
 * /bids 화면에 보일 목록. 결과(낙찰·유찰)가 붙은 행은 기록이라 남기되 중복은 줄인다.
 *  1. 결과 행은 공고번호마다 가장 높은 차수 하나만(나라장터 결과가 000 원공고와 001 변경공고 둘 다에 적혀 두 줄로 보인다)
 *  2. 결과 없는 행은 같은 공고(키) 안의 가장 늦은 결과 행보다 noticeAt 이 늦을 때만 남긴다
 *     (결과가 있는 공고번호보다 먼저 올라온 같은 용역의 결과 없는 행이 '결과 대기'로 따로 뜨지 않게)
 *     공고번호가 다른 '유찰 → 새 공고'는 실제로 따로 있는 두 공고라 둘 다 보인다
 *  3. 결과 없는 행끼리는 latestBids 로 최신 하나만(최신이 취소면 묶음 제외)
 */
export function screenBids (list) {
  const withResult = list.filter(b => b.result)
  const latestByNo = new Map()
  for (const b of withResult) {
    const cur = latestByNo.get(b.bidNo)
    if (!cur || String(b.bidOrd || '') > String(cur.bidOrd || '')) latestByNo.set(b.bidNo, b)
  }
  const results = [...latestByNo.values()]
  const lastResultAt = new Map()
  for (const b of results) {
    const key = dedupKey(b)
    const at = String(b.noticeAt || '')
    if (!lastResultAt.has(key) || at > lastResultAt.get(key)) lastResultAt.set(key, at)
  }
  const rest = list.filter(b => !b.result)
    .filter(b => !lastResultAt.has(dedupKey(b)) || String(b.noticeAt || '') > lastResultAt.get(dedupKey(b)))
  return [...results, ...latestBids(rest)]
}
