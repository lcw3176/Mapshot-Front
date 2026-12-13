import { SITE, CACHE, apiBase } from '../_lib/site'

/**
 * /news/:id 의 index.html 머리말에 그 글의 제목·설명·주소를 심는다. 본문은 그대로 SPA 가 그린다.
 * API 가 죽었거나 느리면 원래 index.html 을 그대로 준다(글 읽기는 막지 않는다).
 */
export async function onRequestGet ({ request, params, env }) {
  const page = await env.ASSETS.fetch(new URL('/', request.url))
  const id = String(params.id)
  if (!/^\d+$/.test(id)) return page

  let meta = null
  let missing = false
  try {
    const res = await fetch(`${apiBase(env)}/news/${id}/meta`, CACHE)
    if (res.ok) meta = await res.json()
    else if (res.status < 500) missing = true
  } catch (e) {
    return page
  }

  if (missing) {
    // 없는 글 번호: 색인하지 않게만 하고 화면은 SPA 의 '불러올 수 없어요'에 맡긴다
    return new HTMLRewriter().on('head', { element: h => h.append('<meta name="robots" content="noindex">', { html: true }) }).transform(page)
  }
  if (!meta) return page

  const url = `${SITE}/news/${id}`
  const title = `${meta.title} | 맵샷 도시뉴스`
  const description = meta.description || '도시계획·도시공학 소식을 맵샷AI가 정리한 브리핑'
  // 보도자료 풀이 글은 품질 확인 전까지 색인하지 않는다(NewsDetailView.vue 의 PRESS_INDEXABLE 과 같은 기준)
  const noindex = meta.track === 'press' && env.VUE_APP_PRESS_INDEXABLE !== 'true'

  const setContent = value => ({ element: el => el.setAttribute('content', value) })
  return new HTMLRewriter()
    .on('title', { element: el => el.setInnerContent(title) })
    .on('meta[name="title"]', setContent(title))
    .on('meta[name="description"]', setContent(description))
    .on('meta[property="og:title"]', setContent(title))
    .on('meta[property="og:description"]', setContent(description))
    .on('meta[property="og:url"]', setContent(url))
    .on('head', {
      element: h => {
        h.append(`<link rel="canonical" href="${url}">`, { html: true })
        h.append('<meta property="og:type" content="article">', { html: true })
        if (noindex) h.append('<meta name="robots" content="noindex">', { html: true })
      }
    })
    .transform(page)
}
