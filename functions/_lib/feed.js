// RSS 2.0 피드를 만드는 공통 조각. /bids/feed.xml, /news/feed.xml 이 쓴다.
// 기획: mapshot-planning plans/2026-12-delivery-channels/README.md
//
// 함정
// - 제목·본문은 LLM 과 외부 공고에서 온 문자열이라 반드시 이스케이프한다. XML 에서 허용 안 되는 제어문자도 뺀다(하나만 있어도 피드 전체가 깨진다).
// - 함수는 GET 만 받는다. `curl -I`(HEAD)로는 이 함수가 안 돌아 헤더가 안 보인다. 확인은 GET 으로(`curl -s -D - -o /dev/null`).
// - 서울 시각은 API 가 "2026-12-18T15:11:57" 처럼 시간대 없이 준다. 피드에는 +0900 을 붙여 쓴다.

import { SITE } from './site'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function esc (value) {
  return String(value == null ? '' : value)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** "2026-12-18T15:11:57(.123)" (서울 시각) → "Fri, 18 Dec 2026 15:11:57 +0900". 못 읽으면 null */
export function rfc822 (local) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(local || ''))
  if (!m) return null
  const [y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4], m[5], m[6] || '00']
  const day = DAYS[new Date(Date.UTC(+y, +mo - 1, +d)).getUTCDay()]
  return `${day}, ${d} ${MONTHS[+mo - 1]} ${y} ${h}:${mi}:${s} +0900`
}

/** 지금 서울 시각을 "2026-12-18T15:11:57" 꼴로(마감 비교용. 문자열 비교가 시각 비교가 된다) */
export function seoulNow (now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 19)
}

/** utm 을 붙인 맵샷 주소(이스케이프 전). medium 은 피드 이름(bids / news) */
export function siteLink (path, medium) {
  return `${SITE}${path}?utm_source=rss&utm_medium=${medium}`
}

/**
 * items: [{ title, link, guid, pubDate(rfc822), description }] — 값은 이미 이스케이프된 문자열.
 * description 은 이스케이프한 텍스트(HTML 태그를 넣지 않는다. 리더마다 해석이 달라 글자로만 쓴다)
 */
export function renderFeed ({ title, link, selfPath, description, items }) {
  const body = items.map(i =>
    '<item>' +
    `<title>${i.title}</title>` +
    `<link>${i.link}</link>` +
    `<guid isPermaLink="false">${i.guid}</guid>` +
    (i.pubDate ? `<pubDate>${i.pubDate}</pubDate>` : '') +
    `<description>${i.description}</description>` +
    '</item>'
  ).join('\n')
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n' +
    `<title>${title}</title>\n<link>${link}</link>\n<description>${description}</description>\n<language>ko</language>\n` +
    `<atom:link href="${SITE}${selfPath}" rel="self" type="application/rss+xml"/>\n` +
    body + '\n</channel>\n</rss>\n'
}

export function feedResponse (xml, extraHeaders = {}) {
  return new Response(xml, {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      // 슬랙·리더가 자주 가져가도 API 는 10분에 한 번(_lib/site.js 의 CACHE). 브라우저·CDN 에도 10분
      'cache-control': 'public, max-age=600',
      ...extraHeaders
    }
  })
}

/** API 가 죽었을 때: 빈 피드 대신 503 을 준다(리더가 '글이 0개'로 오해해 항목을 지우지 않게) */
export function feedUnavailable () {
  return new Response('feed unavailable', { status: 503, headers: { 'retry-after': '600', 'content-type': 'text/plain; charset=utf-8' } })
}
