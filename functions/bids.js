/**
 * /bids(입찰 전체 보기)의 index.html 에 noindex 를 서버 응답으로 심는다.
 * 사람이 검토하지 않은 자동 목록이라 색인하지 않는다(architecture/constraints.md 4번).
 * 화면(BidsView.vue)에서도 meta 를 넣지만 그건 JS 를 돌리는 크롤러에만 닿는다.
 * 네이버 Yeti 같이 JS 를 안 돌리는 크롤러는 이 응답의 meta·헤더만 본다.
 */
export async function onRequestGet ({ request, env }) {
  const page = await env.ASSETS.fetch(new URL('/', request.url))
  const res = new HTMLRewriter()
    .on('head', { element: h => h.append('<meta name="robots" content="noindex">', { html: true }) })
    .transform(page)
  const out = new Response(res.body, res)
  out.headers.set('X-Robots-Tag', 'noindex')
  return out
}
