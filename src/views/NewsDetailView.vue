<template>
  <v-container class="py-6 news-reader">
    <v-row justify="center">
      <!-- 목록(md9/lg8)보다 한 단계 좁게. 1rem 한글 본문은 700px 안쪽이 읽기 편하다 -->
      <v-col cols="12" md="8" lg="7" xl="6">

        <!-- 상단 뒤로가기 -->
        <!-- 공유 버튼은 카드 밖에 둔다. v2 브리핑은 NewsBriefV2 가 제목을 직접 그려 제목 줄에 두면 v1 글에만 보인다 -->
        <div class="d-flex align-center justify-space-between mb-3">
          <v-btn
            variant="text"
            color="success"
            prepend-icon="mdi-arrow-left"
            :to="backLink"
            class="px-2"
          >
            목록으로
          </v-btn>
          <ShareButton v-if="newsStore.post" :post-id="newsStore.post.id" :title="newsStore.post.title"/>
        </div>

        <!-- 로딩 -->
        <div v-if="newsStore.isDetailLoading" class="text-center py-16">
          <v-progress-circular indeterminate color="success" size="48"/>
          <p class="text-body-2 text-medium-emphasis mt-4">불러오는 중…</p>
        </div>

        <!-- 에러 -->
        <v-alert
          v-else-if="newsStore.isDetailError || !newsStore.post"
          type="error"
          variant="tonal"
          class="my-6"
          text="게시글을 불러올 수 없어요."
        />

        <!-- v2 브리핑(mapshot-planning plans/2026-12-news-revamp): 제목·메타까지 컴포넌트가 그린다 -->
        <v-card v-else-if="newsStore.post.brief" variant="outlined" rounded="lg" class="pa-5 pa-sm-7">
          <NewsBriefV2
            :brief="newsStore.post.brief"
            :title="newsStore.post.title"
            :created-date="newsStore.post.createdDate"
            :press-target="pressTarget"
          />
        </v-card>

        <!-- 본문(v1 브리핑·보도자료 풀이) -->
        <v-card v-else variant="outlined" rounded="lg">

          <!-- ① 헤더 -->
          <v-card-item>
            <!-- text-h5 를 안 쓰는 이유: Vuetify 타이포 유틸이 Roboto 를 박아 넣어 .news-reader 서체를 덮는다 -->
            <v-card-title class="text-wrap news-title">
              {{ newsStore.post.title }}
            </v-card-title>
            <div class="text-caption text-medium-emphasis mt-2 news-meta">
              <span>{{ newsStore.formatDate(newsStore.post.createdDate) }}</span>
              <span v-if="sources.length"> · 출처 {{ sources.length }}건</span>
            </div>
          </v-card-item>

          <v-divider/>

          <v-card-text>
            <!-- digest 가 있으면 풍부 UI, 없으면 기존 HTML 본문으로 폴백 -->
            <!-- relatedPosts 는 응답에 오지만 그리지 않는다: 제목이 전부 "도시뉴스 브리핑 (날짜)"라 고를 정보가 없다 -->
            <PressExplainer
              v-if="newsStore.post.track === 'press' && newsStore.post.explainer"
              :explainer="newsStore.post.explainer"
              :press="newsStore.post.press"
            />

            <NewsDigest
              v-else-if="newsStore.post.digest"
              :digest="newsStore.post.digest"
              :sources="sources"
              :press-target="pressTarget"
            />

            <template v-else>
              <div class="news-body" v-html="newsStore.post.content"></div>

              <!-- 폴백 경로의 출처 블록 -->
              <template v-if="sources.length">
                <v-divider class="my-4"/>
                <div class="text-overline text-medium-emphasis mb-1">출처</div>
                <v-list density="compact" class="bg-transparent py-0">
                  <v-list-item
                    v-for="(source, i) in sources"
                    :key="i"
                    :href="source.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="px-0"
                    min-height="28"
                  >
                    <template v-slot:prepend>
                      <v-icon icon="mdi-link-variant" size="small" color="success"/>
                    </template>
                    <v-list-item-title class="text-body-2 text-wrap source-link">
                      {{ source.title }}
                    </v-list-item-title>
                  </v-list-item>
                </v-list>
              </template>
            </template>
          </v-card-text>
        </v-card>

      </v-col>
    </v-row>
  </v-container>
</template>

<script>
import { useNewsStore } from '@/store/news'
import NewsDigest from '@/components/news/NewsDigest.vue'
import NewsBriefV2 from '@/components/news/NewsBriefV2.vue'
import PressExplainer from '@/components/news/PressExplainer.vue'
import ShareButton from '@/components/news/ShareButton.vue'

// 보도자료 풀이 글은 처음엔 검색에 노출하지 않는다. 자동 생성 글을 대량으로 색인시키면 검색엔진 스팸 정책·
// 애드센스 저품질 판정 위험이 있어서, 품질을 본 뒤 운영자가 빌드 환경변수로 연다.
// (mapshot-planning plans/2026-11-city-news-map/explainer.md)
const PRESS_INDEXABLE = process.env.VUE_APP_PRESS_INDEXABLE === 'true'

function setRobots (content) {
  let meta = document.querySelector('meta[name="robots"]')
  if (!content) {
    meta?.remove()
    return
  }
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('name', 'robots')
    document.head.appendChild(meta)
  }
  meta.setAttribute('content', content)
}

export default {
  name: 'NewsDetailView',

  components: { NewsDigest, NewsBriefV2, PressExplainer, ShareButton },

  props: {
    id: [Number, String]
  },

  setup () {
    const newsStore = useNewsStore()
    return { newsStore }
  },

  computed: {
    sources () {
      return (this.newsStore.post && this.newsStore.post.sources) || []
    },
    /** 지도 '도시뉴스에서 읽기'로 들어온 보도자료 번호(#press-{id}) */
    pressTarget () {
      const m = /^#press-(\d+)$/.exec(this.$route.hash || '')
      return m ? Number(m[1]) : null
    },
    backLink () {
      // 목록은 브리핑 하나다. 브리핑 목록에서 들어왔으면 보던 페이지로 돌아간다(새 탭으로 바로 열었으면 1페이지).
      // 지도에서 연 예전 풀이 글은 브리핑 목록 1페이지로 보낸다.
      const query = {}
      const fromBriefing = this.newsStore.post?.track !== 'press'
      if (fromBriefing && this.newsStore.page > 1) query.page = String(this.newsStore.page)
      return { path: '/news', query }
    }
  },

  watch: {
    'newsStore.post' (post) {
      if (post?.title) document.title = `${post.title} | 맵샷 도시뉴스`
      setRobots(post?.track === 'press' && !PRESS_INDEXABLE ? 'noindex' : null)
      this.scrollToPress()
    },
    // 같은 상세 화면 안에서 /news/A → /news/B 로 옮기면 라우터가 컴포넌트를 다시 만들지 않아 created 가 안 돈다.
    // 그래서 주소만 바뀌고 글은 A 가 남았다(2026-12-07 배포 점검에서 발견). 번호가 바뀌면 다시 불러온다.
    id (next, prev) {
      if (String(next) === String(prev)) return
      this.newsStore.loadDetail(next)
    },
    // 같은 브리핑 안에서 #press-1 → #press-2 로만 바뀌면 글은 그대로라 위 post 감시가 안 돈다.
    pressTarget (next) {
      if (next && this.newsStore.post) this.scrollToPress()
    }
  },

  beforeUnmount () {
    setRobots(null)
  },

  methods: {
    /**
     * 글은 비동기로 오므로 브라우저 기본 앵커 이동이 먹지 않는다. 글을 그린 뒤 그 단락으로 직접 옮긴다.
     * 그린 직후 바로 옮기면 웹폰트(Pretendard 서브셋)가 늦게 붙으며 줄바꿈이 바뀌어 단락이 화면 위로 밀려났다
     * (로컬 확인 2026-12-02). 폰트가 준비되고 한 프레임 뒤에 옮긴다.
     * 단락이 없으면(다른 글 번호, 오래된 링크) 글 맨 위에 그대로 둔다.
     */
    async scrollToPress () {
      if (!this.pressTarget) return
      await this.$nextTick()
      if (document.fonts?.ready) await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(resolve))
      document.getElementById(`press-${this.pressTarget}`)?.scrollIntoView({ block: 'start' })
    }
  },

  created () {
    this.newsStore.loadDetail(this.id)
  }
}
</script>

<style scoped>
/* 읽기 화면 서체. Pretendard 는 public/index.html 에서 동적 서브셋으로 불러온다 */
.news-reader {
  font-family: 'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui,
    'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif;
}

.news-title {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.015em;
  word-break: keep-all;
  text-wrap: balance;
}

.news-meta {
  font-variant-numeric: tabular-nums;
}

.news-body :deep(h3) {
  font-size: 1rem;
  font-weight: 700;
  margin: 12px 0 6px;
}

.news-body :deep(p) {
  margin: 6px 0;
  line-height: 1.6;
}

.news-body :deep(ul) {
  padding-left: 20px;
  margin: 6px 0;
}

.news-body :deep(li) {
  margin: 2px 0;
  line-height: 1.5;
}

.source-link {
  color: rgb(var(--v-theme-on-surface));
}

.source-link:hover {
  color: rgb(var(--v-theme-success));
  text-decoration: underline;
}
</style>
