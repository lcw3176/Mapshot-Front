<template>
  <v-container class="py-6 bids-page">
    <v-row justify="center">
      <v-col cols="12" md="9" lg="8">
        <h1 class="page-title">도시계획 용역 입찰</h1>
        <p class="page-desc">
          최근 30일에 나라장터에 올라온 도시계획 관련 용역 공고예요. 브리핑에는 일부만 싣기 때문에 전체를 여기서 볼 수 있어요.
        </p>
        <FeedLink path="/bids/feed.xml" desc="새 입찰 공고를 슬랙이나 RSS 리더로 받아요. 공고명 낱말로 고른 목록이라 빠지거나 섞일 수 있어요."/>

        <p v-if="newsStore.isBidsLoading" class="state">불러오는 중이에요…</p>
        <div v-else-if="newsStore.isBidsError" class="state">
          불러오지 못했어요.
          <v-btn variant="text" color="success" size="small" @click="newsStore.loadBids()">다시 시도</v-btn>
        </div>
        <p v-else-if="!all.length" class="state">최근 30일 공고가 없어요.</p>

        <template v-else>
          <!-- 시도 칩: 브라우저 안에서만 거른다. 선택값은 서버로 보내지 않는다 -->
          <div class="chips" role="group" aria-label="시도 필터">
            <button
              v-for="c in chips"
              :key="c.name"
              type="button"
              class="chip"
              :class="{ 'is-on': region === c.name }"
              :aria-pressed="region === c.name"
              @click="region = c.name"
            >{{ c.name }} {{ c.count }}</button>
          </div>

          <section class="block">
            <h2 class="block-title">마감 전 <span class="count">{{ shown.open.length }}건</span></h2>
            <p v-if="!shown.open.length" class="empty">마감 전인 공고가 없어요.</p>
            <ul v-else class="bids">
              <li v-for="b in shown.open" :key="b.bidNo + b.bidOrd">
                <a :href="b.url" target="_blank" rel="noopener noreferrer" class="bid-title">
                  <span v-if="b.fresh" class="bid-new">새 공고</span>{{ b.title }} ↗
                </a>
                <span class="bid-meta">
                  <span>{{ b.demandOrg || b.noticeOrg }}</span>
                  <span v-if="b.estimatedPrice">추정 {{ won(b.estimatedPrice) }}</span>
                  <span>마감 {{ closeText(b.close) }}</span>
                </span>
              </li>
            </ul>
          </section>

          <section v-if="shown.noDeadline.length" class="block">
            <h2 class="block-title">마감일 미표시 <span class="count">{{ shown.noDeadline.length }}건</span></h2>
            <p class="hint">나라장터 응답에서 마감일을 받지 못한 공고예요(협상 방식 재공고 등). 마감일은 원문에서 확인해 주세요.</p>
            <ul class="bids">
              <li v-for="b in shown.noDeadline" :key="b.bidNo + b.bidOrd">
                <a :href="b.url" target="_blank" rel="noopener noreferrer" class="bid-title">
                  <span v-if="b.fresh" class="bid-new">새 공고</span>{{ b.title }} ↗
                </a>
                <span class="bid-meta">
                  <span>{{ b.demandOrg || b.noticeOrg }}</span>
                  <span v-if="b.estimatedPrice">추정 {{ won(b.estimatedPrice) }}</span>
                </span>
              </li>
            </ul>
          </section>

          <section class="block">
            <h2 class="block-title">결과 나온 공고 <span class="count">{{ shown.results.length }}건</span></h2>
            <p v-if="!shown.results.length" class="empty">결과가 나온 공고가 없어요.</p>
            <ul v-else class="bids">
              <li v-for="b in shown.results" :key="b.bidNo + b.bidOrd">
                <a :href="b.url" target="_blank" rel="noopener noreferrer" class="bid-title">{{ b.title }} ↗</a>
                <span class="bid-meta">
                  <span>{{ b.demandOrg || b.noticeOrg }}</span>
                  <span v-if="b.estimatedPrice">추정 {{ won(b.estimatedPrice) }}</span>
                  <span v-if="b.close" class="bid-closed">마감 {{ closeText(b.close) }}</span>
                </span>
                <span v-if="b.result" class="bid-result" :class="{ 'is-awarded': b.result.status === 'AWARDED' }">
                  <strong>{{ resultHead(b.result) }}</strong>
                  <span v-for="t in resultFacts(b.result)" :key="t">{{ t }}</span>
                </span>
                <span v-else class="bid-result"><strong>마감 지남 · 결과 대기</strong></span>
              </li>
            </ul>
          </section>
        </template>

        <p class="note">
          나라장터 공개 자료를 그대로 옮겼어요(AI를 거치지 않음). 공고명 낱말로 거른 목록이라 빠지거나 섞인 공고가 있을 수 있어요.
          마감일·참가자격은 원문 공고에서 확인해 주세요.
        </p>
      </v-col>
    </v-row>
  </v-container>
</template>

<script>
import { useNewsStore } from '@/store/news'
import FeedLink from '@/components/news/FeedLink.vue'
import { screenBids } from '@/assets/js/bidLatest'
import { bucketBids, closeText, regionOf, won, resultHead, resultFacts } from '@/assets/js/naraBid'

const ALL = '전체'

// 사람이 검토하지 않은 자동 목록이라 검색에 노출하지 않는다(architecture/constraints.md 4번).
// 4주 뒤 색인·광고를 열지는 운영자가 정한다. 이 화면을 떠나면 되돌려야 다음 화면에 noindex 가 남지 않는다(NewsDetailView 와 같은 방식)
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
  name: 'BidsView',

  components: { FeedLink },

  setup () {
    const newsStore = useNewsStore()
    return { newsStore }
  },

  data () {
    return { region: ALL }
  },

  computed: {
    /**
     * 같은 공고(변경·재공고)를 하나로 묶은 목록. 칩 건수·세 묶음·빈 화면 확인이 모두 이 목록 하나를 쓴다(합이 맞게).
     * 변경공고는 차수만 올려 새 행으로 저장돼 같은 공고가 두 줄로 보였다(2026-12-20 운영 31행 중 4행).
     * 결과(낙찰·유찰)가 붙은 행은 기록이라 남기는 규칙은 bidLatest.js 의 screenBids 주석.
     */
    all () {
      return screenBids(this.newsStore.bids)
    },
    /** 칩 건수는 시도별 전체 공고 수(세 묶음 합) */
    chips () {
      const count = {}
      this.all.forEach(b => {
        const r = regionOf(b.demandOrg || b.noticeOrg)
        count[r] = (count[r] || 0) + 1
      })
      const names = Object.keys(count).filter(n => n !== '기타').sort((a, b) => count[b] - count[a] || a.localeCompare(b))
      if (count['기타']) names.push('기타')
      return [{ name: ALL, count: this.all.length }, ...names.map(name => ({ name, count: count[name] }))]
    },
    buckets () {
      return bucketBids(this.all)
    },
    shown () {
      if (this.region === ALL) return this.buckets
      const keep = list => list.filter(b => b.region === this.region)
      return {
        open: keep(this.buckets.open),
        noDeadline: keep(this.buckets.noDeadline),
        results: keep(this.buckets.results)
      }
    }
  },

  created () {
    setRobots('noindex')
    this.newsStore.loadBids(30)
  },

  beforeUnmount () {
    setRobots(null)
  },

  methods: {
    won,
    resultHead,
    resultFacts,
    closeText (d) {
      return closeText(d)
    }
  }
}
</script>

<style scoped>
/* public/index.html 의 전역 글자 크기 규칙 때문에 글자 크기가 상속되지 않는다. 요소마다 크기를 직접 준다 */
.bids-page,
.bids-page * {
  font-family: 'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui,
    'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif;
}

.bids-page {
  word-break: keep-all;
  color: rgba(0, 0, 0, 0.87);
}

.bids-page strong,
.bids-page a,
.bids-page span,
.bids-page li {
  font-size: inherit;
}

.page-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
}

.page-desc {
  margin: 8px 0 0;
  font-size: 0.9375rem;
  line-height: 1.6;
  color: #5f6368;
}

.state {
  margin: 24px 0;
  font-size: 0.9375rem;
  color: #5f6368;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 20px;
}

.chip {
  padding: 4px 12px;
  border: 1px solid #cfd8dc;
  border-radius: 16px;
  background: #fff;
  font-size: 0.8125rem;
  color: #455a64;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}

.chip.is-on {
  border-color: #1565c0;
  background: #e3f2fd;
  color: #1565c0;
  font-weight: 700;
}

.block {
  margin-top: 32px;
  border-top: 1px solid #eceff1;
  padding-top: 20px;
}

.block-title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 800;
}

.count {
  font-size: 0.875rem;
  font-weight: 600;
  color: #5f6368;
}

.hint,
.empty {
  margin: 8px 0 0;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: #757575;
}

.bids {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
}

.bids li {
  padding: 10px 0;
  border-bottom: 1px solid #eceff1;
}

.bids li:last-child {
  border-bottom: none;
}

.bid-title {
  display: block;
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.5;
  color: rgba(0, 0, 0, 0.87);
  text-decoration: none;
}

.bid-title:hover {
  color: #1565c0;
  text-decoration: underline;
}

.bid-new {
  display: inline-block;
  margin-right: 6px;
  padding: 0 6px;
  border-radius: 4px;
  background: #e3f2fd;
  color: #1565c0;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.6;
  vertical-align: 1px;
}

.bid-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  margin-top: 2px;
  font-size: 0.8125rem;
  color: #5f6368;
  font-variant-numeric: tabular-nums;
}

/* 상태는 색이 아니라 글자로 구분한다. 낙찰만 조금 진하게 */
.bid-result {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  margin-top: 6px;
  padding-left: 10px;
  border-left: 3px solid #cfd8dc;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: #455a64;
  font-variant-numeric: tabular-nums;
}

.bid-result.is-awarded {
  border-left-color: #1565c0;
}

.bid-result.is-awarded strong {
  color: #1565c0;
}

.bid-closed {
  color: #9e9e9e;
}

.note {
  margin: 36px 0 0;
  padding-top: 16px;
  border-top: 1px solid #eceff1;
  font-size: 0.75rem;
  line-height: 1.7;
  color: #757575;
}
</style>
