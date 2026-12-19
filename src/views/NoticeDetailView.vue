<template>
    <v-container is-fluid>
        <!-- 불러오는 중·실패. 화면이 빈 채로 멈추지 않게 한다 -->
        <v-row v-if="noticeStore.isError" justify="center">
            <v-col cols="12" class="text-center text-body-2">
                공지를 불러오지 못했어요.
                <v-btn variant="text" color="success" size="small" @click="noticeStore.loadPost(postNumber)">다시 시도</v-btn>
            </v-col>
        </v-row>
        <v-row v-else-if="noticeStore.isLoading" justify="center">
            <v-col cols="12" class="text-center text-body-2">불러오는 중이에요…</v-col>
        </v-row>
        <v-lazy v-else transition="fade-transition" v-model="noticeStore.ready" :options="{threshold: .5}">
            <v-row v-if="display.mdAndUp">
                <v-col>

                </v-col>

                <v-col cols="8">

                    <v-sheet class="d-flex flex-wrap mx-auto pa-10" elevation="1">
                        <div>
                            <v-chip :color=noticeStore.getNoticeTypeClass(noticeStore.notice.noticeType) variant="outlined">
                                {{ noticeStore.notice.noticeType }}
                            </v-chip>
                            <h2 class="text-h5 font-weight-black mt-2">{{ noticeStore.notice.title }}</h2>

                            <div class="text-h font-weight-medium mt-2">
                              {{ noticeStore.formatDate(noticeStore.notice.createdDate) }}
                            </div>

                          <QuillEditor v-model:content="noticeStore.notice.content" theme="bubble" readOnly="true"
                                       contentType="html" class="blockquote text-body-1" />

                        </div>
                    </v-sheet>

                </v-col>

                <v-col>

                </v-col>
            </v-row>

          <v-row v-else>
            <v-col>

              <v-sheet>
                <div>
                  <v-chip :color=noticeStore.getNoticeTypeClass(noticeStore.notice.noticeType) variant="outlined">
                    {{ noticeStore.notice.noticeType }}
                  </v-chip>
                  <h2 class="text-h5 font-weight-black mt-2">{{ noticeStore.notice.title }}</h2>

                  <div class="text-h font-weight-medium mt-2">
                    {{ noticeStore.formatDate(noticeStore.notice.createdDate) }}
                  </div>

                  <QuillEditor v-model:content="noticeStore.notice.content" theme="bubble" readOnly="true"
                               contentType="html" class="blockquote text-body-1" />

                </div>
              </v-sheet>

            </v-col>
          </v-row>
        </v-lazy>
    </v-container>
</template>

<script>
import { useNoticeStore } from '@/store/notice'

import { QuillEditor } from '@vueup/vue-quill'
import '@vueup/vue-quill/dist/vue-quill.bubble.css'

import { ref } from 'vue'
import { useDisplay } from 'vuetify'

export default {
  name: 'NoticeDetailView',
  components: {
    QuillEditor
  },

  setup () {
    const noticeStore = useNoticeStore()

    return {
      noticeStore
    }
  },

  data () {
    const display = ref(useDisplay())

    return {
      display
    }
  },

  created () {
    this.noticeStore.loadPost(this.postNumber)
  },

  methods: {

  },

  props: {
    postNumber: Number
  }
}
</script>
