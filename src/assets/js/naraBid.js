/**
 * 나라장터 용역 입찰 표시용 순수 함수. 도시뉴스 브리핑(NewsBriefV2)과 입찰 전체 보기(BidsView)가 같이 쓴다.
 * 같은 공고가 두 화면에서 다른 문구로 보이지 않게 한 곳에 둔다.
 */

/** 원 → "1억 5,000만 원" (만 원 아래는 버린다, API BriefHtml.won 과 같은 규칙) */
export function won (v) {
  const man = Math.floor(v / 10000)
  const eok = Math.floor(man / 10000)
  const rest = man % 10000
  if (!eok) return `${rest.toLocaleString('ko-KR')}만 원`
  return rest ? `${eok}억 ${rest.toLocaleString('ko-KR')}만 원` : `${eok}억 원`
}

/** 결과 줄의 첫 마디. 협상계약은 개찰 뒤에도 낙찰자가 늦게 정해진다 */
export function resultHead (r) {
  switch (r.status) {
    case 'AWARDED': return `${r.winner} 낙찰`
    case 'FAILED': return '유찰'
    case 'REBID': return '재입찰'
    default: return '개찰 완료 · 낙찰자 결정 전'
  }
}

export function resultFacts (r) {
  const out = []
  if (r.amount) out.push(won(r.amount) + (r.rate ? ` (낙찰률 ${Math.round(r.rate * 10) / 10}%)` : ''))
  if (r.bidders) out.push(`참가 ${r.bidders}곳`)
  const d = /^\d{4}-(\d{2})-(\d{2})/.exec(r.awardedOn || '')
  if (d) out.push(`${+d[1]}/${+d[2]}`)
  return out
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토']

/**
 * "2026-12-24T10:00:00"(/news/bids) 도 "2026-12-24 10:00"(브리핑 JSON) 도 읽는다. 서울 시각.
 * 사파리가 공백 형식을 못 읽어 직접 쪼갠다.
 */
export function parseTime (s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(s || '')
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null
}

/** "12/24(목) 10:00 · D-5" */
export function closeText (d, now = new Date()) {
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const base = `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]}) ${hm}`
  if (d.getTime() <= now.getTime()) return base + ' · 마감됨'
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const day = new Date(d)
  day.setHours(0, 0, 0, 0)
  const left = Math.round((day - today) / 86400000)
  return base + ' · ' + (left === 0 ? '오늘 마감' : `D-${left}`)
}

const SIDO = [
  '서울특별시', '부산광역시', '대구광역시', '인천광역시', '광주광역시', '대전광역시', '울산광역시', '세종특별자치시',
  '경기도', '강원특별자치도', '강원도', '충청북도', '충청남도', '전북특별자치도', '전라북도', '전라남도',
  '경상북도', '경상남도', '제주특별자치도', '전남광주통합특별시'
]

/** 수요기관 이름 앞머리의 시도. 'OO도시개발공사' 처럼 시도 이름으로 시작하지 않으면 '기타' */
export function regionOf (org) {
  const name = (org || '').trim()
  return SIDO.find(s => name.startsWith(s)) || '기타'
}

export const NEW_DAYS = 7

/**
 * 공고마다 정확히 한 묶음에만 넣는다(합 = 전체 건수).
 *  결과가 있으면 results → 마감일이 없으면 noDeadline → 마감 전이면 open → 마감이 지났는데 결과가 없으면 results(결과 대기)
 * 마감일이 없는 공고는 마감이 없는 게 아니라 나라장터 응답에서 마감일을 못 받은 것이다(협상 방식 재공고 등).
 * 그래서 '마감 전'에 넣지 않고 따로 둔다.
 */
export function bucketBids (list, now = new Date()) {
  const open = []
  const noDeadline = []
  const results = []
  for (const b of list) {
    const close = parseTime(b.closeAt)
    const item = {
      ...b,
      close,
      region: regionOf(b.demandOrg || b.noticeOrg),
      waiting: !b.result && close != null && close.getTime() <= now.getTime(),
      fresh: (parseTime(b.noticeAt)?.getTime() ?? 0) > now.getTime() - NEW_DAYS * 86400000
    }
    if (b.result) results.push(item)
    else if (!close) noDeadline.push(item)
    else if (close.getTime() > now.getTime()) open.push(item)
    else results.push(item)
  }
  open.sort((a, b) => a.close - b.close)
  noDeadline.sort((a, b) => (b.noticeAt || '').localeCompare(a.noticeAt || ''))
  results.sort((a, b) => (b.close?.getTime() ?? 0) - (a.close?.getTime() ?? 0))
  return { open, noDeadline, results }
}
