import { createRouter, createWebHistory } from 'vue-router'
import { useLoaderStore } from '@/store/loader'

const routes = [
  {
    path: '/',
    name: 'map',
    component: () => import(/* webpackChunkName: "map" */ '../views/MapView.vue')
  },

  {
    path: '/contact',
    name: 'contact',
    meta: { title: '문의' },
    component: () => import(/* webpackChunkName: "contact" */ '../views/ContactView.vue')
  },

  {
    path: '/faq',
    name: 'faq',
    meta: { title: 'FAQ' },
    component: () => import(/* webpackChunkName: "faq" */ '../views/FAQView.vue')
  },

  {
    path: '/manual',
    name: 'manual',
    meta: { title: '사용법' },
    component: () => import(/* webpackChunkName: "manual" */ '../views/ManualView.vue')
  },

  {
    path: '/notice',
    name: 'noticeSummary',
    meta: { title: '공지사항' },
    component: () => import(/* webpackChunkName: "noticeSummary" */ '../views/NoticeSummaryView.vue')
  },

  {
    path: '/notice/detail/:postNumber',
    name: 'noticeDetail',
    component: () => import(/* webpackChunkName: "noticeDetail" */ '../views/NoticeDetailView.vue'),
    props: true
  },

  {
    path: '/news',
    name: 'news',
    meta: { title: '도시뉴스' },
    component: () => import(/* webpackChunkName: "news" */ '../views/NewsView.vue')
  },

  {
    // /news/:id 와 겹치지 않게 /bids. 사람이 검토하지 않은 자동 목록이라 광고 없음 + noindex 다(architecture/constraints.md 4번)
    path: '/bids',
    name: 'bids',
    meta: { title: '도시계획 용역 입찰' },
    component: () => import(/* webpackChunkName: "bids" */ '../views/BidsView.vue')
  },

  {
    path: '/news/:id',
    name: 'newsDetail',
    component: () => import(/* webpackChunkName: "newsDetail" */ '../views/NewsDetailView.vue'),
    props: true
  },

  // {
  //   path: '/community',
  //   name: 'community',
  //   component: () => import(/* webpackChunkName: "community" */ '../views/CommunityView.vue')
  // },
  //
  // {
  //   path: '/community/:postNumber',
  //   name: 'communityPost',
  //   component: () => import(/* webpackChunkName: "communityPost" */ '../views/CommunityPostView.vue'),
  //   props: true
  // },
  //
  // {
  //   path: '/community/register',
  //   name: 'communityRegister',
  //   component: () => import(/* webpackChunkName: "communityRegister" */ '../views/CommunityRegisterView.vue')
  // },

  {
    path: '/:pathMatch(.*)*',
    redirect: '/404'
  },

  {
    path: '/404',
    name: 'notFound',
    component: () => import(/* webpackChunkName: "notFound" */ '../views/NotFoundView.vue')
  }

]

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes
})

router.beforeEach((to, from, next) => {
  const loaderStore = useLoaderStore()

  loaderStore.isLoading = true

  setTimeout(() => {
    next()
  }, 1)
})
// 탭 제목. 글 상세(/news/:id)는 글을 불러온 뒤 NewsDetailView 가 다시 바꾼다.
// 링크 미리보기·크롤러용 제목은 Cloudflare 함수(functions/news/[id].js)가 HTML 에 따로 심는다.
export const SITE_TITLE = 'MapShot'
router.afterEach((to) => {
  document.title = to.meta && to.meta.title ? `${to.meta.title} | ${SITE_TITLE}` : SITE_TITLE
  const loaderStore = useLoaderStore()
  loaderStore.isLoading = false
})

export default router
