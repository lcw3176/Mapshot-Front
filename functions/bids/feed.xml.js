import { CACHE, apiBase } from '../_lib/site'
import { latestBids } from '../../src/assets/js/bidLatest'
import { esc, rfc822, seoulNow, siteLink, renderFeed, feedResponse, feedUnavailable } from '../_lib/feed'

/**
 * /bids/feed.xml — 도시계획 용역 입찰 RSS. 슬랙 `/feed subscribe`·RSS 리더용.
 * 새 공고 1건 = 항목 1개. 마감 전 공고만, 새로 올라온 순. 항목 링크는 나라장터 원문.
 * /bids 와 같이 사람이 거르지 않은 자동 목록이라 색인하지 않는다(X-Robots-Tag: noindex).
 * 기획: mapshot-planning plans/2026-12-delivery-channels/README.md
 */
const MAX_ITEMS = 50
const DAYS = 14

function won (n) {
  return Number.isFinite(n) && n > 0 ? `${Math.round(n).toLocaleString('en-US')}원` : '미정'
}

export async function onRequestGet ({ env }) {
  let bids
  try {
    const res = await fetch(`${apiBase(env)}/news/bids?days=${DAYS}`, CACHE)
    if (!res.ok) return feedUnavailable()
    bids = await res.json()
    if (!Array.isArray(bids)) return feedUnavailable()
  } catch (e) {
    return feedUnavailable()
  }

  const now = seoulNow()
  // 먼저 같은 공고(변경·재공고)를 묶어 최신 하나만 남기고, 그다음 마감 지난 것을 뺀다.
  // 순서가 거꾸로면 마감이 지난 최신 공고 대신 옛 차수가 살아난다(src/assets/js/bidLatest.js)
  const items = latestBids(bids.filter(b => b && b.bidNo && b.title && b.url))
    .filter(b => !b.closeAt || b.closeAt >= now)
    .slice(0, MAX_ITEMS)
    .map(b => {
      const org = b.demandOrg || b.noticeOrg || ''
      const close = b.closeAt ? String(b.closeAt).slice(0, 16).replace('T', ' ') : '미정'
      const desc = [
        org && `수요기관 ${org}`,
        `추정가격 ${won(b.estimatedPrice)}`,
        `마감 ${close}`,
        `맵샷에서 전체 보기: ${siteLink('/bids', 'bids')}`
      ].filter(Boolean).join(' · ')
      return {
        title: esc(b.title),
        link: esc(b.url),
        guid: esc(`${b.bidNo}-${b.bidOrd || '000'}`),
        pubDate: rfc822(b.noticeAt),
        description: esc(desc)
      }
    })

  const xml = renderFeed({
    title: '맵샷 도시계획 용역 입찰',
    link: 'https://kmapshot.com/bids',
    selfPath: '/bids/feed.xml',
    description: esc('나라장터에 올라온 도시계획 관련 용역 공고 중 마감 전인 것. 출처: 조달청 나라장터(공공데이터포털). 공고명 낱말로 고른 목록이라 빠지거나 섞일 수 있어요.'),
    items
  })
  return feedResponse(xml, { 'x-robots-tag': 'noindex' })
}
