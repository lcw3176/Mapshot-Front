<template>
  <div class="feed-link">
    <button type="button" class="feed-toggle" :aria-expanded="open" @click="open = !open">
      <v-icon icon="mdi-rss" size="16" class="mr-1"/>슬랙·RSS로 받기
    </button>
    <div v-show="open" class="feed-panel">
      <p class="feed-text">
        {{ desc }} 슬랙 채널에는 아래 한 줄을 입력하면 붙어요. 리더 앱에서는 주소만 추가하면 돼요.
      </p>
      <div class="feed-row">
        <code class="feed-code">{{ url }}</code>
        <v-btn size="small" variant="tonal" color="success" @click="copy(url, '주소를 복사했어요')">주소 복사</v-btn>
      </div>
      <div class="feed-row">
        <code class="feed-code">/feed subscribe {{ url }}</code>
        <v-btn size="small" variant="tonal" color="success" @click="copy('/feed subscribe ' + url, '슬랙 명령을 복사했어요')">명령 복사</v-btn>
      </div>
      <p v-if="msg" class="feed-msg" role="status">{{ msg }}</p>
    </div>
  </div>
</template>

<script>
// 탭 밖에서 받는 통로(RSS). 기획: mapshot-planning plans/2026-12-delivery-channels/README.md
// 광고 옆에 두지 않는다(화면 맨 위 설명 줄 아래). 글자 크기는 전역 규칙 때문에 요소마다 직접 준다.
const SITE = 'https://kmapshot.com'

export default {
  name: 'FeedLink',

  props: {
    /** 피드 경로. 예: /bids/feed.xml */
    path: { type: String, required: true },
    /** 무엇을 받는지 한 줄 */
    desc: { type: String, required: true }
  },

  data () {
    return { open: false, msg: '' }
  },

  computed: {
    url () {
      return SITE + this.path
    }
  },

  methods: {
    async copy (text, ok) {
      try {
        await navigator.clipboard.writeText(text)
        this.msg = ok
      } catch (e) {
        this.msg = '복사하지 못했어요. 위 글자를 직접 선택해 복사해 주세요'
      }
    }
  }
}
</script>

<style scoped>
.feed-link {
  margin: 4px 0 12px;
  word-break: keep-all;
}

.feed-toggle {
  font-size: 0.875rem;
  color: rgb(var(--v-theme-success));
  background: none;
  border: 0;
  padding: 4px 0;
  cursor: pointer;
}

.feed-panel {
  margin-top: 6px;
  padding: 10px 12px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 8px;
}

.feed-text,
.feed-msg {
  margin: 0 0 8px;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: rgba(0, 0, 0, 0.6);
}

.feed-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.feed-code {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  white-space: nowrap;
  font-size: 0.75rem;
  background: rgba(0, 0, 0, 0.04);
  border-radius: 4px;
  padding: 6px 8px;
}
</style>
