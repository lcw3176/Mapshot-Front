<template>
  <!--
    브리핑에 실린 국토교통부 보도자료. 지도의 '도시뉴스에서 읽기'가 /news/{브리핑}#press-{id} 로 와서
    해당 단락으로 스크롤한다(NewsDetailView). 도착한 단락은 잠깐 강조해 어디를 보면 되는지 알려준다.
    (mapshot-planning plans/2026-12-news-unify)
  -->
  <section class="briefing-press">
    <h2 class="group-title">국토교통부 보도자료</h2>

    <article
      v-for="p in items"
      :id="`press-${p.pressId}`"
      :key="p.pressId"
      class="press"
      :class="{ 'is-target': targetId === p.pressId }"
    >
      <h3 class="press-title">{{ p.title }}</h3>

      <p class="press-meta">
        <span v-if="p.regions?.length">
          <v-icon icon="mdi-map-marker-outline" size="14" class="mr-1"/>{{ p.regions.map(r => r.label).join(', ') }}
        </span>
        <span v-else>전국</span>
        <span v-if="p.department"> · {{ p.department }}</span>
      </p>

      <p v-if="p.summary" class="press-summary">{{ p.summary }}</p>
      <ul v-if="p.points?.length" class="press-points">
        <li v-for="(point, i) in p.points" :key="i">{{ point }}</li>
      </ul>

      <div class="press-actions">
        <a :href="p.url" target="_blank" rel="noopener noreferrer" class="press-link">
          <v-icon size="14" class="mr-1">mdi-open-in-new</v-icon>원문 보기
        </a>
        <router-link v-for="r in p.regions || []" :key="r.code" :to="mapLink(r)" class="press-link">
          <v-icon size="14" class="mr-1">mdi-map-search-outline</v-icon>맵샷 지도에서 {{ r.label }} 보기
        </router-link>
      </div>
    </article>

    <p class="press-note">
      국토교통부 보도자료(공공누리 제1유형, 출처표시)를 맵샷AI가 정리했어요. 숫자·날짜는 원문을 기준으로 확인해 주세요.
    </p>
  </section>
</template>

<script>
export default {
  name: 'BriefingPress',

  props: {
    items: { type: Array, required: true },
    /** 지도에서 찍고 들어온 보도자료 번호(#press-{id}). 그 단락을 강조한다 */
    targetId: { type: Number, default: null }
  },

  methods: {
    /** 지도 화면을 도시소식이 켜진 상태로 열고 그 지역을 고른다(MapView.openPressFromQuery). 풀이 글과 같은 링크 */
    mapLink (r) {
      // 좌표는 주소창에 싣지 않는다(위경도 숫자 표시 금지, MapView.openPressFromQuery 주석). 지도가 코드로 대표점을 찾는다.
      return { path: '/', query: { press: r.code } }
    }
  }
}
</script>

<style scoped>
.group-title {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: rgb(var(--v-theme-success));
  margin: 40px 0 18px;
}

.group-title::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(var(--v-theme-on-surface), 0.12);
}

.press {
  /* 앵커로 스크롤될 때 상단 고정 바에 제목이 가리지 않게 */
  scroll-margin-top: 80px;
  padding: 14px 16px;
  margin: 0 -16px;
  border-radius: 10px;
  transition: background-color 0.6s ease;
}

.press + .press {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}

.press.is-target {
  background: rgba(var(--v-theme-success), 0.08);
}

.press-title {
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.5;
  margin: 0 0 4px;
}

.press-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  font-size: 0.8125rem;
  color: rgba(var(--v-theme-on-surface), 0.6);
  margin: 0 0 8px;
}

.press-meta span {
  font-size: inherit;
}

.press-summary {
  font-size: 1rem;
  line-height: 1.8;
  margin: 0 0 6px;
}

.press-points {
  margin: 0 0 8px;
  padding-left: 20px;
}

.press-points li {
  font-size: 0.95rem;
  line-height: 1.7;
}

.press-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
}

.press-link {
  display: inline-flex;
  align-items: center;
  font-size: 0.8125rem;
  color: rgb(var(--v-theme-success));
  text-decoration: none;
}

.press-link:hover {
  text-decoration: underline;
}

.press-note {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.55);
  margin: 12px 0 0;
}
</style>
