<template>
  <!--
    도시뉴스 v2 브리핑 (mapshot-planning plans/2026-12-news-revamp).
    순서: 제목(그날 1번 사실) → 메타 → 오늘 3줄 → 오늘의 발표 → 짧은 소식 → 다가오는 일정 → 그 밖의 국토부 발표 → 용어.
    빈 블록은 그리지 않는다. 출처는 항목마다 바로 옆에 둔다(맨 아래 목록 없음).
    지도 '도시뉴스에서 읽기'가 #press-{id} 로 오므로 보도자료가 실린 곳마다 그 id 를 단다.
  -->
  <article class="brief">
    <header class="brief-head">
      <p class="kicker">도시뉴스 · {{ day }}</p>
      <h1 class="headline">{{ title }}</h1>
      <p class="meta">{{ meta }}</p>
    </header>

    <section v-if="brief.tldr?.length" class="tldr" aria-label="오늘 3줄">
      <p class="block-label">오늘 3줄</p>
      <ol>
        <li v-for="(line, i) in brief.tldr" :key="i">{{ line }}</li>
      </ol>
    </section>

    <section
      v-if="brief.lead"
      :id="brief.lead.pressId ? `press-${brief.lead.pressId}` : null"
      class="lead"
      :class="{ 'is-target': isTarget(brief.lead.pressId) }"
    >
      <div class="lead-tag">
        <span class="tag">{{ brief.lead.pressId ? '오늘의 발표' : '오늘의 소식' }}</span>
        <span v-if="brief.lead.pressId" class="tag-sub">국토교통부 보도자료</span>
      </div>
      <h2 class="lead-title">{{ brief.lead.title }}</h2>
      <dl v-if="brief.lead.facts?.length" class="facts">
        <div v-for="(f, i) in brief.lead.facts" :key="i" class="fact">
          <dt>{{ f.label }}</dt>
          <dd>{{ f.value }}</dd>
        </div>
      </dl>
      <p class="body">{{ brief.lead.body }}</p>
      <p v-if="brief.lead.impact" class="impact"><span class="impact-label">해석</span>{{ brief.lead.impact }}</p>
      <div class="item-foot">
        <a v-for="(s, i) in brief.lead.sources" :key="i" :href="s.url" target="_blank" rel="noopener noreferrer" class="src">
          {{ s.press ? '원문 보기' : s.title }} ↗
        </a>
        <span class="grow"/>
        <router-link v-for="p in brief.lead.places || []" :key="p.code" :to="mapLink(p)" class="place">
          <v-icon size="13" class="mr-1">mdi-map-marker-outline</v-icon>{{ p.label }}
        </router-link>
      </div>
    </section>

    <section v-if="brief.items?.length" class="block">
      <h2 class="block-title">짧은 소식</h2>
      <div
        v-for="(it, i) in brief.items"
        :id="it.pressId ? `press-${it.pressId}` : null"
        :key="i"
        class="item"
        :class="{ 'is-target': isTarget(it.pressId) }"
      >
        <p v-if="it.label" class="item-label">{{ it.label }}</p>
        <h3 class="item-title">{{ it.title }}</h3>
        <p class="body">{{ it.body }}</p>
        <p v-if="it.impact" class="impact"><span class="impact-label">해석</span>{{ it.impact }}</p>
        <div class="item-foot">
          <template v-if="(it.sources || []).length === 1">
            <a :href="it.sources[0].url" target="_blank" rel="noopener noreferrer" class="src">
              {{ it.sources[0].press ? '국토부 원문' : '기사 1건' }} ↗
            </a>
          </template>
          <details v-else-if="(it.sources || []).length > 1" class="src-group">
            <summary class="src">{{ sourcesLabel(it) }}</summary>
            <a v-for="(s, j) in it.sources" :key="j" :href="s.url" target="_blank" rel="noopener noreferrer" class="src-row">{{ s.title }} ↗</a>
          </details>
          <span v-if="regionText(it)" class="regions">· {{ regionText(it) }}</span>
          <span class="grow"/>
          <router-link v-for="p in it.places || []" :key="p.code" :to="mapLink(p)" class="place">
            <v-icon size="13" class="mr-1">mdi-map-marker-outline</v-icon>{{ p.label }}
          </router-link>
        </div>
      </div>
    </section>

    <section v-if="brief.schedule?.length" class="block">
      <h2 class="block-title">다가오는 일정</h2>
      <ul class="schedule">
        <li v-for="(s, i) in brief.schedule" :key="i">
          <span class="when">{{ s.date }}</span><span>{{ s.text }}</span>
        </li>
      </ul>
    </section>

    <section v-if="brief.bids?.length" class="block">
      <h2 class="block-title">이번 주 도시계획 용역 입찰</h2>
      <ul class="bids">
        <li v-for="b in brief.bids" :key="b.url">
          <a :href="b.url" target="_blank" rel="noopener noreferrer" class="bid-title">
            <span v-if="b.fresh" class="bid-new">새 공고</span>{{ b.title }} ↗
          </a>
          <span class="bid-meta">
            <span>{{ b.org }}</span>
            <span v-if="b.price">추정 {{ won(b.price) }}</span>
            <span v-if="b.closeAt" :class="{ 'bid-closed': closed(b) }">마감 {{ closeText(b) }}</span>
          </span>
          <!-- 마감 전 공고만. 낙찰 결과 줄·마감 지난 공고에는 두지 않는다(plans/2026-12-bid-calendar) -->
          <span v-if="calendarable(b)" class="bid-cal">
            <button type="button" class="bid-cal-toggle" :aria-expanded="calOpen === b.url" @click="calOpen = calOpen === b.url ? null : b.url">
              캘린더에 넣기
            </button>
            <span v-show="calOpen === b.url" class="bid-cal-menu">
              <a :href="googleUrl(b)" target="_blank" rel="noopener noreferrer" @click="trackCal('google', b)">Google 캘린더</a>
              <button type="button" @click="downloadIcs(b)">.ics 파일(아웃룩·애플)</button>
            </span>
          </span>
          <span v-if="b.result" class="bid-result" :class="{ 'is-awarded': b.result.status === 'AWARDED' }">
            <strong>{{ resultHead(b.result) }}</strong>
            <span v-for="t in resultFacts(b.result)" :key="t">{{ t }}</span>
          </span>
        </li>
      </ul>
      <p v-if="brief.bidsTotal > brief.bids.length" class="bid-more">
        외 {{ brief.bidsTotal - brief.bids.length }}건 · 마감이 가까운 순으로 {{ brief.bids.length }}건만 실었어요
      </p>
      <!-- 공고가 8건 이하인 날에는 '외 n건'이 없어서, 전체 목록으로 가는 길은 늘 둔다 -->
      <router-link :to="{ name: 'bids' }" class="bid-all">입찰 전체 보기 →</router-link>
    </section>

    <section v-if="brief.awards?.length" class="block">
      <h2 class="block-title">이번 주 낙찰 결과</h2>
      <ul class="bids">
        <li v-for="b in brief.awards" :key="b.url">
          <a :href="b.url" target="_blank" rel="noopener noreferrer" class="bid-title">{{ b.title }} ↗</a>
          <span class="bid-meta">
            <span>{{ b.org }}</span>
            <span v-if="b.price">추정 {{ won(b.price) }}</span>
          </span>
          <span v-if="b.result" class="bid-result is-awarded">
            <strong>{{ resultHead(b.result) }}</strong>
            <span v-for="t in resultFacts(b.result)" :key="t">{{ t }}</span>
          </span>
        </li>
      </ul>
      <p v-if="brief.awardsTotal > brief.awards.length" class="bid-more">
        외 {{ brief.awardsTotal - brief.awards.length }}건 · 최근 낙찰 순으로 {{ brief.awards.length }}건만 실었어요
      </p>
      <router-link :to="{ name: 'bids' }" class="bid-all">입찰·낙찰 전체 보기 →</router-link>
    </section>

    <section v-if="brief.morePress?.length" class="block">
      <h2 class="block-title">그 밖의 국토부 발표</h2>
      <ul class="more">
        <li
          v-for="s in brief.morePress"
          :id="s.pressId ? `press-${s.pressId}` : null"
          :key="s.pressId || s.url"
          :class="{ 'is-target': isTarget(s.pressId) }"
        >
          <a :href="s.url" target="_blank" rel="noopener noreferrer">{{ s.title }} ↗</a>
          <p v-if="s.note" class="more-note">{{ s.note }}</p>
        </li>
      </ul>
    </section>

    <section v-if="brief.glossary?.length" class="block">
      <h2 class="block-title">용어</h2>
      <p v-for="(t, i) in brief.glossary" :key="i" class="term"><strong>{{ t.term }}</strong> {{ t.explanation }}</p>
    </section>

    <p class="note">
      AI가 국토교통부 보도자료(공공누리 제1유형)와 언론 기사 요약을 바탕으로 썼고, 숫자·날짜는 원문과 자동으로 대조했습니다.
      <template v-if="brief.bids?.length || brief.awards?.length">입찰·낙찰 정보는 나라장터 공개 자료를 그대로 옮겼습니다(AI를 거치지 않음). 개찰 결과는 나오는 대로 채웁니다.</template>
      판단은 각 항목의 원문을 확인해 주세요.
    </p>
  </article>
</template>

<script>
import { won, resultHead, resultFacts } from '@/assets/js/naraBid'
import { googleUrl, icsText, icsFileName, wallMs, bidIdOf } from '@/assets/js/bidCalendar'

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
/** 한글 읽기 속도(분당 글자). 약 3분 같은 대략값만 보여준다 */
const CHARS_PER_MIN = 500

export default {
  name: 'NewsBriefV2',

  props: {
    brief: { type: Object, required: true },
    title: { type: String, required: true },
    createdDate: { type: String, default: null },
    /** 지도에서 찍고 들어온 보도자료 번호(#press-{id}). 그 항목을 강조한다 */
    pressTarget: { type: Number, default: null }
  },

  data () {
    return { calOpen: null }
  },

  computed: {
    all () {
      return [this.brief.lead, ...(this.brief.items || [])].filter(Boolean)
    },
    day () {
      if (!this.createdDate) return ''
      const d = new Date(this.createdDate)
      if (Number.isNaN(d.getTime())) return ''
      return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`
    },
    meta () {
      const sources = this.all.flatMap(i => i.sources || [])
      const press = new Set(sources.filter(s => s.press).map(s => s.url))
      ;(this.brief.morePress || []).forEach(s => press.add(s.url))
      const news = new Set(sources.filter(s => !s.press).map(s => s.url))
      const basis = [press.size ? `국토부 발표 ${press.size}건` : null, news.size ? `기사 ${news.size}건` : null]
        .filter(Boolean).join(', ')
      return ['약 ' + this.minutes + '분', 'AI 요약', basis ? basis + ' 기반' : null].filter(Boolean).join(' · ')
    },
    minutes () {
      const text = [...(this.brief.tldr || []), ...this.all.flatMap(i => [i.title, i.body, i.impact])].join('')
      return Math.max(1, Math.round(text.length / CHARS_PER_MIN))
    }
  },

  methods: {
    isTarget (pressId) {
      return pressId != null && pressId === this.pressTarget
    },
    /** 보도자료에 같은 사건 기사가 붙으면 "국토부 원문 · 기사 2건" */
    sourcesLabel (it) {
      const news = it.sources.filter(s => !s.press).length
      return news === it.sources.length ? `기사 ${news}건` : `국토부 원문 · 기사 ${news}건`
    },
    /** 기사 묶음은 지역 코드가 없어 이름만. 보도자료는 지도 링크(places)로 대신한다 */
    regionText (it) {
      if ((it.places || []).length) return ''
      return (it.regions || []).join(', ')
    },
    // 문구 함수는 입찰 전체 보기(BidsView)와 같이 쓴다
    won,
    resultHead,
    resultFacts,
    /** "yyyy-MM-dd HH:mm"(서울 시각) → Date. 사파리가 공백 형식을 못 읽어 직접 쪼갠다 */
    closeDate (b) {
      const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(b.closeAt || '')
      return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null
    },
    googleUrl,
    /** 마감 전이고 결과 줄이 없는 공고에만 버튼. 기기 시간대와 무관하게 서울 시각 기준으로 비교한다(bidCalendar.js 주석) */
    calendarable (b) {
      const wall = wallMs(b.closeAt)
      return wall != null && !b.result && wall - 9 * 3600 * 1000 > Date.now()
    },
    downloadIcs (b) {
      const text = icsText(b)
      if (!text) return
      const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = icsFileName(b)
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      this.trackCal('ics', b)
    },
    /** GA4 bid_calendar_add. 측정이 실패해도 일정 만들기는 이미 끝났다 */
    trackCal (method, b) {
      try {
        const id = bidIdOf(b.url)
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'bid_calendar_add', { method, bid_no: id ? `${id.no}-${id.ord}` : '' })
        }
      } catch (e) {
        // 측정은 일정 만들기를 막지 않는다
      }
    },
    closed (b) {
      const d = this.closeDate(b)
      return d != null && d.getTime() <= Date.now()
    },
    /** "12/20(토) 11:00 · D-5". 지난 글을 나중에 열면 '마감됨' */
    closeText (b) {
      const d = this.closeDate(b)
      if (!d) return b.closeAt
      const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      const base = `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]}) ${hm}`
      if (this.closed(b)) return base + ' · 마감됨'
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const day = new Date(d)
      day.setHours(0, 0, 0, 0)
      const left = Math.round((day - today) / 86400000)
      return base + ' · ' + (left === 0 ? '오늘 마감' : `D-${left}`)
    },
    /** 지도 화면을 도시소식이 켜진 상태로 열고 그 지역을 고른다(BriefingPress.mapLink 와 같은 링크) */
    mapLink (p) {
      // 좌표는 주소창에 싣지 않는다(위경도 숫자 표시 금지, MapView.openPressFromQuery 주석). 지도가 코드로 대표점을 찾는다.
      return { path: '/', query: { press: p.code } }
    }
  }
}
</script>

<style scoped>
/*
 * public/index.html 의 전역 `* { font-family: NanumSquareNeoBold; font-size: calc(1rem * 1.02) }` 가
 * 모든 요소에 직접 걸려서 상속이 안 된다. 굵기가 하나뿐인 서체라 제목·본문 위계가 사라졌다(로컬 확인 2026-12-13).
 * 이 블록 안에서만 읽기 서체(Pretendard, NewsDetailView .news-reader 와 같은 스택)로 되돌리고,
 * 크기는 아래 클래스들이 정한다(이 규칙이 먼저 와야 뒤의 클래스 규칙이 이긴다).
 */
.brief,
.brief * {
  font-family: 'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui,
    'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif;
}

.brief strong,
.brief a,
.brief span,
.brief summary,
.brief details,
.brief li {
  font-size: inherit;
}

.brief {
  word-break: keep-all;
  color: rgba(0, 0, 0, 0.87);
  font-size: 1rem;
}

.kicker {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 700;
  color: #1565c0;
  letter-spacing: 0.02em;
}

.headline {
  margin: 8px 0 0;
  font-size: 1.625rem;
  font-weight: 800;
  line-height: 1.35;
  letter-spacing: -0.015em;
  text-wrap: balance;
}

.meta {
  margin: 10px 0 0;
  font-size: 0.8125rem;
  color: #5f6368;
  font-variant-numeric: tabular-nums;
}

.tldr {
  margin-top: 24px;
  background: #f5f8fc;
  border-radius: 8px;
  padding: 16px 20px;
}

.block-label {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 700;
  color: #1565c0;
}

.tldr ol {
  margin: 8px 0 0;
  padding-left: 20px;
  font-size: 1rem;
  line-height: 1.7;
}

.tldr li + li {
  margin-top: 4px;
}

.lead {
  margin-top: 36px;
  scroll-margin-top: 80px;
}

.lead-tag {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tag {
  font-size: 0.75rem;
  font-weight: 700;
  color: #fff;
  background: #1565c0;
  border-radius: 4px;
  padding: 3px 8px;
}

.tag-sub {
  font-size: 0.8125rem;
  color: #5f6368;
}

.lead-title {
  margin: 12px 0 0;
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.4;
}

.facts {
  margin: 14px 0 0;
  border-top: 1px solid #cfd8dc;
}

.fact {
  display: flex;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid #eceff1;
  font-size: 0.9375rem;
  line-height: 1.6;
}

.fact dt {
  flex: 0 0 88px;
  color: #5f6368;
}

.fact dd {
  margin: 0;
  font-weight: 600;
}

.body {
  margin: 8px 0 0;
  font-size: 1rem;
  line-height: 1.75;
}

.impact {
  margin: 12px 0 0;
  border: 1px dashed #b0bec5;
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: #37474f;
}

.impact-label {
  font-size: 0.75rem;
  font-weight: 700;
  color: #546e7a;
  margin-right: 6px;
}

.item-foot {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-size: 0.8125rem;
  color: #5f6368;
}

.grow {
  flex: 1;
}

.src {
  color: #1565c0;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}

.src:hover {
  text-decoration: underline;
}

.src-group summary {
  list-style: none;
}

.src-group summary::-webkit-details-marker {
  display: none;
}

.src-group summary::after {
  content: ' ▾';
}

.src-group[open] summary::after {
  content: ' ▴';
}

.src-row {
  display: block;
  margin-top: 6px;
  color: #3c4043;
  text-decoration: none;
  line-height: 1.5;
}

.src-row:hover {
  color: #1565c0;
  text-decoration: underline;
}

.place {
  display: inline-flex;
  align-items: center;
  border: 1px solid #c8d6e5;
  border-radius: 999px;
  padding: 3px 10px;
  color: #1565c0;
  text-decoration: none;
}

.place:hover {
  background: #f0f6fd;
}

.block {
  margin-top: 36px;
  border-top: 1px solid #eceff1;
  padding-top: 24px;
}

.block-title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 800;
}

.item {
  padding: 16px 0;
  border-bottom: 1px solid #f0f0f0;
  scroll-margin-top: 80px;
}

.item:last-child {
  border-bottom: 0;
}

.item-label {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 700;
  color: #2e7d32;
}

.item-title {
  margin: 4px 0 0;
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.45;
}

.schedule {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  font-size: 0.9375rem;
  line-height: 1.6;
}

.schedule li {
  display: grid;
  grid-template-columns: 7.5em minmax(0, 1fr);
  gap: 12px;
  padding: 4px 0;
}

.when {
  font-weight: 700;
  color: #1565c0;
  font-variant-numeric: tabular-nums;
}

.more {
  margin: 12px 0 0;
  padding-left: 18px;
  font-size: 0.9375rem;
  line-height: 1.6;
}

.more li {
  padding: 3px 0;
  scroll-margin-top: 80px;
}

.more a {
  color: #3c4043;
  text-decoration: none;
}

.more-note {
  margin: 2px 0 0;
  font-size: 0.8125rem;
  color: #5f6368;
}

.more a:hover {
  color: #1565c0;
  text-decoration: underline;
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

.bid-cal {
  display: block;
  margin-top: 2px;
  font-size: 0.8125rem;
}

.bid-cal-toggle,
.bid-cal-menu button,
.bid-cal-menu a {
  font-size: 0.8125rem;
  color: rgb(var(--v-theme-success));
  background: none;
  border: 0;
  padding: 2px 0;
  cursor: pointer;
  text-decoration: underline;
}

.bid-cal-menu {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  margin-left: 12px;
}

.bid-closed {
  color: #9e9e9e;
}

.bid-all {
  display: inline-block;
  margin-top: 8px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1565c0;
  text-decoration: none;
}

.bid-all:hover {
  text-decoration: underline;
}

.bid-more {
  margin: 8px 0 0;
  font-size: 0.8125rem;
  color: #757575;
}

.term {
  margin: 10px 0 0;
  font-size: 0.9375rem;
  line-height: 1.7;
}

.note {
  margin: 36px 0 0;
  padding-top: 16px;
  border-top: 1px solid #eceff1;
  font-size: 0.75rem;
  line-height: 1.7;
  color: #757575;
}

/* 지도에서 찍고 들어온 보도자료: 잠깐 강조(BriefingPress 와 같은 뜻) */
.is-target {
  animation: target-flash 2.4s ease-out;
  border-radius: 8px;
}

@keyframes target-flash {
  0%, 30% { background: #fff8e1; box-shadow: 0 0 0 8px #fff8e1; }
  100% { background: transparent; box-shadow: 0 0 0 8px transparent; }
}

@media (max-width: 600px) {
  .headline { font-size: 1.375rem; }
  .lead-title { font-size: 1.25rem; }
  .tldr { padding: 14px 16px; }
}
</style>
