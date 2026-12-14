<template>
  <!-- 범위 공공자료 길잡이: 분홍 칸을 잡으면 같은 범위의 공공자료를 어디서 받는지 알려준다.
       기획: mapshot-planning:plans/2026-12-range-data-guide/README.md

       지키는 것(이유는 기획서 '한계 점검'):
       - 링크만 건다. 맵샷은 파일을 만들거나 저장하지 않는다.
       - 바로가기 URL 은 고정 주소만 쓴다. 지번·PNU·도엽번호·좌표를 URL 에 싣지 않는다
         (GTM/GA 가 바깥 링크 클릭 URL 을 기록할 수 있어서 위치가 분석 도구로 샌다). 지번은 복사 버튼으로만 건넨다.
       - 화면에 경위도 숫자를 내지 않는다(보안고시 제9조). 도엽번호는 색인이라 괜찮다.
       - 구글 지도를 고른 상태에서는 숨긴다(Google Maps ToS §3.2.3(e)(iii), MapView 에서 v-if).
       - 옆에 광고를 두지 않는다(constraints.md 4번). -->
  <section class="range-guide" aria-label="이 범위 공공자료">
    <header class="range-guide__header">
      <button type="button" class="range-guide__toggle" :aria-expanded="open" @click="open = !open">
        <v-icon size="18" icon="mdi-folder-download-outline"/>
        <span class="range-guide__title">이 범위 공공자료</span>
        <v-icon size="18" :icon="open ? 'mdi-chevron-down' : 'mdi-chevron-up'"/>
      </button>
    </header>

    <div v-if="open" class="range-guide__body">
      <div class="range-guide__item">
        <div class="range-guide__label">
          수치지도 1:5,000 도엽
          <span class="range-guide__muted">{{ sheets.s5k.length }}장</span>
        </div>
        <div class="range-guide__codes">
          <code v-for="c in shown5k" :key="c">{{ c }}</code>
          <span v-if="hidden5k > 0" class="range-guide__muted">외 {{ hidden5k }}장</span>
        </div>
        <div class="range-guide__label range-guide__label--sub">
          1:25,000 도엽
          <span class="range-guide__codes range-guide__codes--inline">
            <code v-for="c in sheets.s25k" :key="c">{{ c }}</code>
          </span>
        </div>
        <div class="range-guide__actions">
          <v-btn size="x-small" variant="tonal" prepend-icon="mdi-content-copy" @click="copy(sheets.s5k.join(', '), '도엽번호')">
            도엽번호 복사
          </v-btn>
          <v-btn size="x-small" variant="text" append-icon="mdi-open-in-new"
                 href="https://map.ngii.go.kr/ms/map/NlipMap.do" target="_blank" rel="noopener">
            국토정보맵
          </v-btn>
        </div>
        <p class="range-guide__hint">도엽 경계 근처면 옆 도엽도 같이 받으세요. 다운로드는 국토정보맵 로그인이 필요해요.</p>
      </div>

      <div class="range-guide__item">
        <div class="range-guide__label">
          연속지적도 · 건물 파일
          <span v-if="region" class="range-guide__muted">{{ region }} 파일을 받으세요</span>
        </div>
        <div class="range-guide__actions">
          <v-btn size="x-small" variant="text" append-icon="mdi-open-in-new"
                 href="https://www.vworld.kr/dtmk/dtmk_ntads_s002.do?svcCde=NA&dsId=23" target="_blank" rel="noopener">
            연속지적도
          </v-btn>
          <v-btn size="x-small" variant="text" append-icon="mdi-open-in-new"
                 href="https://www.vworld.kr/dtmk/dtmk_ntads_s002.do?svcCde=NA&dsId=18" target="_blank" rel="noopener">
            GIS건물통합정보
          </v-btn>
        </div>
        <p class="range-guide__hint">브이월드 파일 다운로드(시도 단위, 출처 표시 조건)예요.</p>
      </div>

      <div class="range-guide__item">
        <div class="range-guide__label">토지이용계획</div>
        <div class="range-guide__actions">
          <v-btn size="x-small" variant="tonal" prepend-icon="mdi-content-copy" :disabled="!jibun"
                 @click="copy(jibun, '지번')">
            지번 복사
          </v-btn>
          <v-btn size="x-small" variant="text" append-icon="mdi-open-in-new"
                 href="https://www.eum.go.kr/web/ar/lu/luLandDet.jsp" target="_blank" rel="noopener">
            토지이음
          </v-btn>
          <v-btn v-if="isSeoul" size="x-small" variant="text" append-icon="mdi-open-in-new"
                 href="https://smap.seoul.go.kr/" target="_blank" rel="noopener">
            S-Map(서울 3D)
          </v-btn>
        </div>
        <p class="range-guide__hint">가운데 지점 지번이에요. 토지이음 검색창에 붙여 넣으세요.</p>
      </div>

      <p v-if="copied" class="range-guide__copied" role="status">{{ copied }} 복사했어요</p>
    </div>
  </section>
</template>

<script>
import { useMapStore } from '@/store/map'
import { captureCorners } from '@/assets/js/captureBounds'
import { boundsOfCorners, sheetsInBounds } from '@/assets/js/mapSheets'

const MAX_SHOWN_5K = 12

export default {
  name: 'RangeDataGuide',
  setup () {
    return { mapStore: useMapStore() }
  },
  data: () => ({
    open: true,
    copied: ''
  }),
  computed: {
    sheets () {
      const m = this.mapStore
      const corners = captureCorners(m.mapRadius?.level, Number(m.lat), Number(m.lng))
      const b = boundsOfCorners(corners)
      return b ? sheetsInBounds(b.south, b.north, b.west, b.east) : { s5k: [], s25k: [] }
    },
    shown5k () {
      return this.sheets.s5k.slice(0, MAX_SHOWN_5K)
    },
    hidden5k () {
      return Math.max(0, this.sheets.s5k.length - MAX_SHOWN_5K)
    },
    jibun () {
      return this.mapStore.bunziAddress || ''
    },
    // 카카오 주소의 첫 단어(서울, 경기, 세종특별자치시 …). 브이월드 시도 파일을 고를 때 쓴다.
    region () {
      return this.jibun.split(' ')[0] || ''
    },
    isSeoul () {
      return this.region.startsWith('서울')
    }
  },
  methods: {
    async copy (text, what) {
      if (!text) return
      try {
        await navigator.clipboard.writeText(text)
        this.copied = what
      } catch {
        this.copied = ''
      }
      clearTimeout(this.copiedTimer)
      this.copiedTimer = setTimeout(() => { this.copied = '' }, 2000)
    }
  },
  beforeUnmount () {
    clearTimeout(this.copiedTimer)
  }
}
</script>

<style scoped>
.range-guide {
  width: 300px;
  max-height: calc(100% - 80px);
  overflow-y: auto;
  background: rgb(var(--v-theme-surface));
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  font-size: 13px;
}
.range-guide__toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 8px 12px;
  background: none;
  border: 0;
  cursor: pointer;
  color: inherit;
}
.range-guide__title {
  flex: 1;
  text-align: left;
  font-weight: 600;
}
.range-guide__body {
  padding: 0 12px 10px;
}
.range-guide__item {
  padding: 8px 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.range-guide__label {
  font-weight: 600;
  margin-bottom: 4px;
}
.range-guide__label--sub {
  font-weight: 400;
  margin-top: 6px;
}
.range-guide__muted {
  font-weight: 400;
  opacity: 0.7;
  margin-left: 4px;
}
.range-guide__codes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.range-guide__codes--inline {
  display: inline-flex;
  margin-left: 4px;
}
.range-guide__codes code {
  font-size: 12px;
  padding: 1px 4px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.range-guide__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}
.range-guide__hint {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.7;
}
.range-guide__copied {
  margin: 6px 0 0;
  font-size: 12px;
  color: rgb(var(--v-theme-info));
}
</style>
