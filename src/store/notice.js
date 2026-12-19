import { defineStore } from 'pinia'
import dayjs from 'dayjs'

import axios from 'axios'
import { cacheAdapterEnhancer } from 'axios-extensions'

const api = axios.create({
  headers: { 'Cache-Control': 'no-cache' },
  adapter: cacheAdapterEnhancer(axios.getAdapter(axios.defaults.adapter))
})

const apiUrl = process.env.VUE_APP_API_URL

api.interceptors.response.use(
  (response) => {
    return response
  },
  (err) => {
    // 네트워크 오류처럼 응답 자체가 없으면 err.response 가 없다. 그대로 읽으면 TypeError 가 나서 원래 오류가 묻히고 화면이 빈다.
    if (err.response && err.response.status === 404) {
      window.location.href = '/404'
    }

    return Promise.reject(err)
  }
)

async function getContent (id) {
  const response = await api.get(apiUrl + '/notice/' + id)
  return response.data
}

async function getSummary (id) {
  const response = await api.get(apiUrl + '/notice?page=' + id)
  return response.data
}

export const useNoticeStore = defineStore('noticeStore', {

  state: () => ({
    notice: Object,
    notices: [],
    nowPage: 0,
    totalPage: 0,
    // 불러오는 중·실패 표시(/bids 와 같은 패턴). 화면이 빈 채로 멈추지 않게 한다
    isLoading: false,
    isError: false
  }),

  getters: {},

  actions: {
    async loadPost (id) {
      this.isLoading = true
      this.isError = false
      try {
        this.notice = await getContent(id)
      } catch (e) {
        this.isError = true
      } finally {
        this.isLoading = false
      }
    },

    async loadPostList (id) {
      this.isLoading = true
      this.isError = false
      try {
        const data = await getSummary(id)

        this.totalPage = data.totalPage
        this.notices = data.notices
      } catch (e) {
        this.isError = true
      } finally {
        this.isLoading = false
      }
    },

    formatDate (dateString) {
      const date = dayjs(dateString)

      return date.format('YYYY.MM.DD HH:mm')
    },

    formatDateWithoutHour (dateString) {
      const date = dayjs(dateString)

      return date.format('YYYY.MM.DD')
    },

    getNoticeTypeClass (noticeType) {
      switch (noticeType) {
        case '업데이트':
          return 'success'
        case '점검예정':
          return 'warning'
        case '오류수정':
          return 'error'
      }
    }
  }
})
