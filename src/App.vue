<template>
  <v-overlay :model-value="loaderStore.isLoading" class="align-center justify-center" z-index="9999" persistent>
    <Moon-loader color="#43A047" size="60px"/>
  </v-overlay>

  <v-layout>
    <v-app-bar elevation="2" v-if="display.mdAndUp">

      <template v-slot:prepend>
        <span
          @click="this.$router.push('/')"
          style="cursor: pointer; font-size: 1.4rem; font-weight: 700; letter-spacing: 0.08em; padding: 0 12px;"
        >Mapshot</span>
      </template>

      <v-spacer/>

      <v-btn
        v-for="item in desktop"
        :key="item.title"
        :to="item.path"
        :prepend-icon="item.icon"
        variant="text"
        rounded="lg"
        class="mx-1"
      >
        {{ item.title }}
      </v-btn>

    </v-app-bar>

    <v-bottom-navigation v-else grow bg-color="surface" elevation="4">
      <v-btn v-for="item in mobile" :key="item.title" color="success" :to="item.path">
        <v-icon>{{ item.icon }}</v-icon>
        <span style="font-size:0.65rem">{{ item.title }}</span>
      </v-btn>
    </v-bottom-navigation>

    <v-main>
      <MaintenanceBanner/>
      <router-view></router-view>
      <!-- /bids(입찰 전체 보기)는 사람이 검토하지 않은 자동 목록이라 광고를 켜지 않는다(constraints.md 4번) -->
      <!-- 하단 multiplex 광고는 글 페이지(뉴스·사용법·FAQ…)에만. 지도 화면은 한 화면에 꽉 차서
           이 광고가 첫 화면 밖(스크롤해야 보임)에 깔려 노출이 거의 없었고, 안 보이는 광고는 사이트 전체
           viewability 를 깎아 단가를 떨어뜨린다. 지도 화면 광고는 MapView 의 패널 슬롯이 담당. -->
      <!-- matched.length 체크: 첫 로드 때 라우트가 정해지기 전(name 이 undefined)에 잠깐 마운트돼
           지도 화면에서 광고 요청이 한 번 새어 나가는 걸 막는다 -->
      <AdsView v-if="display.mdAndUp && $route.matched.length && $route.name !== 'map' && $route.name !== 'bids'"/>
    </v-main>

  </v-layout>
</template>

<script>
import AdsView from './views/AdsView'
import MaintenanceBanner from './components/MaintenanceBanner'
import { useLoaderStore } from '@/store/loader'
import { useDisplay } from 'vuetify'
import { ref } from 'vue'
import MoonLoader from 'vue-spinner/src/MoonLoader.vue'

export default {
  components: {
    AdsView,
    MaintenanceBanner,
    MoonLoader
  },

  setup () {
    const loaderStore = useLoaderStore()
    return { loaderStore }
  },

  data () {
    const display = ref(useDisplay())

    return {
      display,
      desktop: [
        { title: '사용법', path: '/manual', icon: 'mdi-school-outline' },
        { title: '도시뉴스', path: '/news', icon: 'mdi-newspaper-variant-outline' },
        { title: '공지사항', path: '/notice', icon: 'mdi-bullhorn-outline' },
        { title: '문의', path: '/contact', icon: 'mdi-email-edit-outline' },
        { title: 'FAQ', path: '/faq', icon: 'mdi-frequently-asked-questions' }
      ],
      mobile: [
        { title: '홈', path: '/', icon: 'mdi-home-outline' },
        { title: '사용법', path: '/manual', icon: 'mdi-school-outline' },
        { title: '도시뉴스', path: '/news', icon: 'mdi-newspaper-variant-outline' },
        { title: '공지사항', path: '/notice', icon: 'mdi-bullhorn-outline' }
      ]
    }
  }
}
</script>
