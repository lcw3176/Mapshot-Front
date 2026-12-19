<template>
  <span class="share-wrap">
    <v-btn
      variant="text"
      color="success"
      prepend-icon="mdi-share-variant-outline"
      class="px-2"
      @click="share"
    >
      공유
    </v-btn>
    <v-snackbar v-model="toast" :timeout="2500" color="success" rounded="lg">
      {{ toastText }}
    </v-snackbar>
  </span>
</template>

<script>
// 공유 링크는 현재 주소(location.href)가 아니라 이 글의 대표 주소로 만든다. 지금 주소에는 ?page=, #press- 가 섞여 있을 수 있다.
// 대표 주소는 functions/news/[id].js 의 canonical 과 같다(utm 은 canonical 에 섞이지 않는다).
// 효과 측정: 누를 때 GA4 이벤트 news_share, 공유 링크로 들어온 방문은 utm_source=share 로 센다
// (mapshot-planning plans/2026-12-news-revamp/README.md 공유하기)
const SITE = 'https://kmapshot.com'

export default {
  name: 'ShareButton',

  props: {
    /** 글 번호 */
    postId: { type: [Number, String], required: true },
    title: { type: String, default: '' }
  },

  data () {
    return { toast: false, toastText: '' }
  },

  computed: {
    link () {
      return `${SITE}/news/${this.postId}?utm_source=share`
    }
  },

  methods: {
    async share () {
      let method = 'copy'
      if (navigator.share) {
        method = 'native'
        try {
          await navigator.share({ title: this.title, url: this.link })
        } catch (e) {
          // 공유창을 닫은 것(AbortError)은 실패가 아니다. 이벤트도 보내지 않는다
          if (e && e.name === 'AbortError') return
          method = 'copy'
          if (!(await this.copy())) return
        }
      } else if (!(await this.copy())) {
        return
      }
      this.track(method)
    },

    /** 링크 복사. 성공하면 true. 실패하면 직접 복사할 수 있게 안내한다 */
    async copy () {
      try {
        await navigator.clipboard.writeText(this.link)
        this.notify('링크를 복사했어요')
        return true
      } catch (e) {
        this.notify('복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요')
        return false
      }
    },

    notify (text) {
      this.toastText = text
      this.toast = true
    },

    track (method) {
      try {
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'news_share', { method, post_id: String(this.postId) })
        }
      } catch (e) {
        // 측정이 실패해도 공유는 이미 끝났다
      }
    }
  }
}
</script>

<style scoped>
.share-wrap {
  display: inline-block;
}
</style>
