// Cloudflare Pages Functions 공통 값. (mapshot-planning plans/2026-12-growth/README.md 0번)
//
// 왜 함수를 두나: 이 사이트는 Vue SPA 라 모든 주소가 같은 index.html(제목 'MapShot')을 받는다.
// 카카오톡·슬랙 링크 미리보기와 자바스크립트를 돌리지 않는 크롤러는 글마다 다른 제목·설명을 못 본다.
// 그래서 /news/:id, /sitemap.xml 과 /bids(noindex 만) 만 함수가 받아 HTML 머리말을 바꿔 준다. 나머지 정적 파일은 함수를 거치지 않는다.
// 피드(/bids/feed.xml, /news/feed.xml)도 함수다. 머리말이 아니라 RSS 를 만든다(_lib/feed.js).
//
// 비용: Workers 무료 한도(하루 10만 요청) 안. 함수가 도는 건 /news/:id, /sitemap.xml, /bids, 두 피드 요청뿐이다.
// 함수 실행은 요청마다 센다. 10분 캐시는 API 호출에만 걸린다(같은 글을 여러 봇이 불러도 API 는 한 번).

export const SITE = 'https://kmapshot.com'
export const DEFAULT_API = 'https://api.kmapshot.com'
export const CACHE = { cf: { cacheTtl: 600, cacheEverything: true } }

export function apiBase (env) {
  return (env && env.META_API_URL) || DEFAULT_API
}
