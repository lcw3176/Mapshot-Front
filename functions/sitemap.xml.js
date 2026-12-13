import { SITE, CACHE, apiBase } from './_lib/site'

// 손으로 만들던 public/sitemap.xml 은 없앴다: 지금은 없는 /community/* 주소가 들어 있었고 /news 글이 하나도 없었다.
const STATIC_PATHS = ['/', '/news', '/manual', '/faq', '/notice', '/contact']

export async function onRequestGet ({ env }) {
  let entries = []
  try {
    const res = await fetch(`${apiBase(env)}/news/sitemap`, CACHE)
    if (res.ok) entries = await res.json()
  } catch (e) {
    // API 가 안 되면 고정 페이지만이라도 준다
  }

  const urls = STATIC_PATHS.map(p => `<url><loc>${SITE}${p}</loc></url>`)
  for (const e of entries) {
    if (!Number.isInteger(e.id)) continue
    const lastmod = typeof e.createdDate === 'string' ? `<lastmod>${e.createdDate.slice(0, 10)}</lastmod>` : ''
    urls.push(`<url><loc>${SITE}/news/${e.id}</loc>${lastmod}</url>`)
  }
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n'
  return new Response(xml, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' }
  })
}
