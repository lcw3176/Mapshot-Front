// 입찰 목록에서 같은 공고를 하나로 묶는다. /bids/feed.xml 이 쓴다.
// 기획: mapshot-planning plans/2026-12-delivery-channels/README.md
//
// 왜 필요한가: 변경공고·재공고는 차수(bidOrd)만 올려 새 행으로 저장된다(운영 /news/bids 에서 001 변경공고 확인).
// 그대로 피드에 내면 같은 공고가 두 번 나가 슬랙 구독자에게 알림이 두 번 간다(2026-12-20 운영 피드 20건 중 2쌍).
// 같은 용역이 공고번호가 달라 재공고로 다시 올라오는 경우도 있어, API 의 브리핑 꼭지(Mapshot-API:NaraBidQueryService.forBrief)와
// 같은 방식(공고명에서 괄호·[대괄호]·'재공고'·'변경'·공백을 지운 문자열)으로 묶는다.
// 다른 점 하나: 수요기관(없으면 공고기관)을 키에 넣는다. 브리핑 규칙은 괄호를 통째로 지워서 '도시관리계획(재정비) 수립 용역' 처럼
// 지역명이 괄호 안에만 있는 흔한 공고명이 서로 다른 기관끼리 한 키로 합쳐진다. 피드는 '새 공고 1건 = 항목 1개'를 약속하는 알림이라
// 공고가 빠지는 것이 중복보다 나쁘다. 그래서 브리핑보다 보수적으로 묶는다.
// 묶음에서는 noticeAt 이 가장 늦은 행이 그 공고의 현재 모습이다. 그 행이 취소공고면 묶음 전체를 뺀다
// (취소된 공고를 '마감 전'으로 알리지 않는다).

const STRIP = /\([^)]*\)|\[[^\]]*\]|재공고|변경|\s/g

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
    if (seen.has(key)) continue
    seen.add(key)
    // '취소공고' 와 똑같은지가 아니라 '취소' 가 들어 있는지로 본다(나라장터 공고 종류 이름이 늘 같다는 보장이 없다)
    if (String(b.kind || '').includes('취소')) continue
    out.push(b)
  }
  return out
}
