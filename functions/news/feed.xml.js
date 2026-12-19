import { CACHE, apiBase } from '../_lib/site'
import { esc, rfc822, siteLink, renderFeed, feedResponse, feedUnavailable } from '../_lib/feed'

/**
 * /news/feed.xml — 도시뉴스 브리핑 RSS. 제목 + 오늘 3줄 + 글 링크. 본문 전체는 싣지 않는다.
 * 브리핑은 AI 요약이라 항목마다 'AI 요약' 을 밝힌다(화면과 같은 표시).
 * 기획: mapshot-planning plans/2026-12-delivery-channels/README.md
 */
const MAX_ITEMS = 20

export async function onRequestGet ({ env }) {
  let posts
  try {
    const res = await fetch(`${apiBase(env)}/news/list?track=briefing&page=1`, CACHE)
    if (!res.ok) return feedUnavailable()
    const data = await res.json()
    posts = data && data.posts
    if (!Array.isArray(posts)) return feedUnavailable()
  } catch (e) {
    return feedUnavailable()
  }

  const items = posts
    .filter(p => p && Number.isInteger(p.id) && p.title)
    .slice(0, MAX_ITEMS)
    .map(p => {
      const lines = (Array.isArray(p.tldr) ? p.tldr : []).filter(Boolean)
      const text = lines.length ? lines.map((l, i) => `${i + 1}. ${l}`).join(' ') : (p.preview || '')
      const url = siteLink(`/news/${p.id}`, 'news')
      return {
        title: esc(p.title),
        link: esc(url),
        guid: esc(`news-${p.id}`),
        pubDate: rfc822(p.createdDate),
        description: esc(`[AI 요약] ${text} · ${url}`)
      }
    })

  const xml = renderFeed({
    title: '맵샷 도시뉴스 브리핑',
    link: 'https://kmapshot.com/news',
    selfPath: '/news/feed.xml',
    description: esc('도시계획·도시공학 소식을 맵샷AI가 정리한 브리핑. 제목과 오늘 3줄만 싣고 원문은 글에서 볼 수 있어요.'),
    items
  })
  return feedResponse(xml)
}
