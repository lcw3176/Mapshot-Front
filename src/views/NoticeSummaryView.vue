<template>
  <v-container is-fluid>

    <!-- 불러오는 중·실패·0건. 화면이 빈 채로 멈추지 않게 한다(/bids 와 같은 패턴) -->
    <v-row v-if="noticeStore.isLoading && !noticeStore.notices.length" justify="center">
      <v-col cols="12" class="text-center text-body-2">불러오는 중이에요…</v-col>
    </v-row>
    <v-row v-else-if="noticeStore.isError" justify="center">
      <v-col cols="12" class="text-center text-body-2">
        공지를 불러오지 못했어요.
        <v-btn variant="text" color="success" size="small" @click="noticeStore.loadPostList(noticeStore.nowPage)">다시 시도</v-btn>
      </v-col>
    </v-row>
    <v-row v-else-if="!noticeStore.notices.length" justify="center">
      <v-col cols="12" class="text-center text-body-2">등록된 공지가 없어요.</v-col>
    </v-row>

    <v-row v-else-if="display.mdAndUp">
      <v-col>

      </v-col>

      <v-col cols="8">
        <v-table class="text-body-1">
          <thead>
          <tr>
            <th class="text-left">
              No
            </th>
            <th class="text-left">
              카테고리
            </th>

            <th class="text-left">
              제목
            </th>

            <th class="text-left">
              작성일
            </th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="notice in noticeStore.notices" :key="notice.id">

            <td>{{ notice.id }}</td>
            <td>
              <v-chip :color=noticeStore.getNoticeTypeClass(notice.noticeType) variant="outlined">
                {{ notice.noticeType }}
              </v-chip>
            </td>
            <td>
              <v-list-item :to="{ path: `/notice/detail/${notice.id}` }"> {{
                  notice.title
                }}
              </v-list-item>
            </td>
            <td>{{ noticeStore.formatDateWithoutHour(notice.createdDate) }}</td>
          </tr>
          </tbody>
        </v-table>

        <v-pagination v-model="noticeStore.nowPage" @click="noticeStore.loadPostList(noticeStore.nowPage)"
                      :length="noticeStore.totalPage"></v-pagination>

      </v-col>

      <v-col>

      </v-col>
    </v-row>

    <v-row v-else>

      <v-col>

        <v-table>
          <thead>
          <tr>
            <th class="text-left">
              제목
            </th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="notice in noticeStore.notices" :key="notice.id">

            <td>
              <v-list-item :to="{ path: `/notice/detail/${notice.id}` }">
                {{ notice.title }}
                <v-list-item-subtitle>{{ noticeStore.formatDateWithoutHour(notice.createdDate) }}</v-list-item-subtitle>
              </v-list-item>
            </td>
          </tr>
          </tbody>
        </v-table>

        <v-pagination v-model="noticeStore.nowPage" @click="noticeStore.loadPostList(noticeStore.nowPage)"
                      :length="noticeStore.totalPage"></v-pagination>

      </v-col>
    </v-row>
  </v-container>

</template>

<script>
import { useNoticeStore } from '@/store/notice'
import { ref } from 'vue'
import { useDisplay } from 'vuetify'

export default {
  name: 'NoticeView',
  data () {
    const display = ref(useDisplay())

    return {
      notices: [],
      loadNum: 0,
      display

    }
  },

  setup () {
    const noticeStore = useNoticeStore()

    return {
      noticeStore
    }
  },

  created () {
    this.noticeStore.loadPostList(this.noticeStore.nowPage)
  }
}

</script>
