import { defineStore } from 'pinia'
import dayjs from 'dayjs'
import axios from 'axios'

const api = axios.create({
  headers: { 'Cache-Control': 'no-cache' }
})

const apiUrl = process.env.VUE_APP_API_URL

/**
 * 도시뉴스 갈래. 2026-12-02 부터 브리핑 한 갈래다(mapshot-planning plans/2026-12-news-unify).
 *  - briefing: 하루 1편, 뉴스 기사를 LLM 이 묶어 요약한 브리핑
 * 예전 '보도자료 풀이'(press) 갈래는 목록에서 뺐다. 기존 풀이 글은 지도에서 누를 때만 상세로 열린다.
 * 갈래가 다시 늘 수 있어 구조는 남겨 둔다(하나면 탭을 그리지 않는다).
 */
export const TRACKS = [
  { value: 'briefing', label: '브리핑', desc: '매일 11시, 도시계획 실무에 영향 있는 국토부 발표와 기사를 3분 분량으로 정리해요' }
]

async function getPage (track, page) {
  // 게시글 목록 한 페이지(10건). 형식: { posts: [{ id, title, preview, createdDate, track }], page, totalPages, totalElements }
  // 예전 /news/recent 는 최신 30건만 줘서 그보다 오래된 글을 볼 수 없었다.
  const response = await api.get(apiUrl + '/news/list', { params: { track, page } })
  return response.data
}

async function getDetail (id) {
  // 상세 조회 시 서버에서 조회수가 증가한다(어드민 집계용, 사용자에겐 비노출).
  const response = await api.get(apiUrl + '/news/' + id)
  return response.data
}

async function getBids (days) {
  // 용역 입찰공고 목록(최근 days 일, 최대 200건). 낙찰·개찰 결과(result)가 붙어 있다. 응답은 배열
  const response = await api.get(apiUrl + '/news/bids', { params: { days } })
  return response.data
}

/** 목록의 '새 브리핑' 표시 기준: 상세로 읽은 가장 큰 브리핑 번호. 기기마다 따로(localStorage) */
const LAST_SEEN_KEY = 'news:lastSeenBriefId'

export function lastSeenBriefId () {
  try {
    const v = parseInt(localStorage.getItem(LAST_SEEN_KEY), 10)
    return Number.isFinite(v) ? v : null
  } catch (e) {
    return null // 사파리 개인정보 보호 모드 등에서 localStorage 가 막혀도 목록은 떠야 한다
  }
}

function markSeen (post) {
  if (!post?.brief || !post.id) return
  try {
    const prev = lastSeenBriefId()
    if (prev == null || post.id > prev) localStorage.setItem(LAST_SEEN_KEY, String(post.id))
  } catch (e) {
    // 저장 못 해도 읽기에는 지장 없다
  }
}

// loadDetail 요청 순번. 늦게 온 이전 응답을 버리는 데만 쓰여 상태로 둘 필요가 없다
let detailSeq = 0

export const useNewsStore = defineStore('newsStore', {

  state: () => ({
    track: 'briefing',
    page: 1,
    totalPages: 0,
    posts: [],
    post: null,
    isLoading: false,
    isError: false,
    isDetailLoading: false,
    isDetailError: false,
    bids: [],
    isBidsLoading: false,
    isBidsError: false
  }),

  actions: {
    async loadRecent (track, page = 1) {
      if (track) this.track = track
      this.page = page
      this.isLoading = true
      this.isError = false
      try {
        const data = await getPage(this.track, this.page)
        this.posts = data.posts
        this.totalPages = data.totalPages
      } catch (e) {
        this.isError = true
        this.posts = []
        this.totalPages = 0
      } finally {
        this.isLoading = false
      }
    },

    async loadDetail (id) {
      // 글을 빨리 옮겨 다니면 먼저 보낸 요청이 늦게 도착해 지금 글을 덮을 수 있다. 마지막 요청만 반영한다.
      const seq = ++detailSeq
      this.isDetailLoading = true
      this.isDetailError = false
      this.post = null
      try {
        const post = await getDetail(id)
        if (seq === detailSeq) {
          this.post = post
          markSeen(post)
        }
      } catch (e) {
        if (seq === detailSeq) {
          this.isDetailError = true
          this.post = null
        }
      } finally {
        if (seq === detailSeq) this.isDetailLoading = false
      }
    },

    async loadBids (days = 30) {
      this.isBidsLoading = true
      this.isBidsError = false
      try {
        const data = await getBids(days)
        this.bids = Array.isArray(data) ? data : []
      } catch (e) {
        this.isBidsError = true
        this.bids = []
      } finally {
        this.isBidsLoading = false
      }
    },

    formatDate (dateString) {
      if (!dateString) {
        return ''
      }
      return dayjs(dateString).format('YYYY.MM.DD HH:mm')
    }
  }
})
