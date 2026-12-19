import { defineStore } from 'pinia'
import { markRaw } from 'vue'
import { LatLng, Radius } from '@/assets/js/mapshot.min'
import { captureCorners } from '@/assets/js/captureBounds'
import { usePressMapStore } from '@/store/pressMap'
import { addressItems, newSearch } from '@/assets/js/placeSearch'
import { missingCaptureSettings, missingSettingsMessage, templateOpenParams, willOpenTemplate } from '@/assets/js/captureCheck'

const apiUrl = process.env.VUE_APP_API_URL
const MAP_SETTINGS_KEY = 'mapshot_map_settings'
// 검색 결과(목록 줄·번호 핀)를 마지막으로 누른 시각. 상태가 아니라 모듈 변수라 화면을 다시 그리지 않는다
let lastPickAt = 0
const PICK_GUARD_MS = 400

const SAVEABLE_KEYS = ['baseMap', 'company', 'layers', 'layerMode', 'traceMode', 'noLabel', 'onlyLayers', 'addTopography']

/** 장소 검색 결과 번호 마커(파란 핀 + 흰 숫자) SVG data URI. 목록의 번호 표시(map.css .markerbg)와 같은 색 */
function numberedMarkerSrc (n) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40" viewBox="0 0 30 40">' +
    '<path d="M15 39C15 39 2 24.5 2 14.5a13 13 0 0 1 26 0C28 24.5 15 39 15 39z" fill="#1e88e5" stroke="#fff" stroke-width="2"/>' +
    '<text x="15" y="19" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#fff">' +
    n + '</text></svg>'
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg)
}

export const useMapStore = defineStore('map', {

  state: () => ({
    map: '',
    markers: [],
    // 장소 검색 한 번마다 올라가는 순번. 지난 검색의 늦은 응답을 버리는 데 쓴다(plans/2026-12-map-address-search)
    searchSeq: 0,
    ps: '',
    infowindow: '',
    geocoder: '',
    lat: '',
    lng: '',
    roadAddress: '',
    bunziAddress: '',
    coor: '',
    rectangle: null,
    mapRadius: '',
    baseMap: '',
    company: '',
    layers: [],
    layerMode: false,
    traceMode: false,
    inProgress: false,
    noLabel: false,
    onlyLayers: false,
    addTopography: false,

    radiusArr: {
      1: Radius.One,
      2: Radius.Two,
      5: Radius.Five,
      10: Radius.Ten
    },

    baseMapArr: {
      일반: 'basic',
      위성: 'satellite_base',
      하이브리드: 'satellite'
    },

    companyArr: {
      네이버: 'naver',
      카카오: 'kakao',
      구글: 'google'
    },

    progressBarValue: 0,
    progressBarMax: 100,
    progressBarLoading: false,

    baseMapStyles: {
      일반: kakao.maps.MapTypeId.ROADMAP,
      위성: kakao.maps.MapTypeId.SKYVIEW
    },

    currentMapStyle: ''
  }),

  getters: {},

  actions: {
    async init () {
      const mapContainer = document.getElementById('map')
      const mapOption = {
        center: new kakao.maps.LatLng(37.56813070741759, 126.97899146359276),
        level: 7
      }

      // 카카오 객체는 markRaw 로 넣는다. Pinia 상태에 그냥 넣으면 반응형 프록시로 감싸져서, 카카오 내부 배열이
      // 프록시로 바뀌고 이벤트 처리 중 'Cannot read properties of null' 이 난다(도시소식을 켜고 드래그하면
      // 지도가 안 움직였다). 지도 객체는 바뀌는지 추적할 필요가 없으니 반응성을 끈다.
      this.map = markRaw(new kakao.maps.Map(mapContainer, mapOption))
      this.geocoder = new kakao.maps.services.Geocoder()
      this.markers = []
      this.ps = new kakao.maps.services.Places()
      this.infowindow = new kakao.maps.InfoWindow({ zIndex: 1 })

      this.coor = new LatLng()
      this.mapRadius = Radius.Two
      this.baseMap = ''

      this.currentMapStyle = this.baseMapStyles['일반']

      // 기본값 할당 이후에 저장된 값으로 덮어씀
      this.loadSettings()

      // 설정 변경 시 자동 저장 (loadSettings 이후 등록)
      this.$subscribe((mutation, state) => {
        this.saveSettings()
      })
    },

    saveSettings () {
      const radiusKey = Object.entries(this.radiusArr).find(([, v]) => v === this.mapRadius)?.[0] ?? null
      const data = { mapRadiusKey: radiusKey }
      SAVEABLE_KEYS.forEach(k => { data[k] = this[k] })
      localStorage.setItem(MAP_SETTINGS_KEY, JSON.stringify(data))
    },

    loadSettings () {
      try {
        const raw = localStorage.getItem(MAP_SETTINGS_KEY)
        if (!raw) return
        const saved = JSON.parse(raw)

        if (saved.mapRadiusKey != null && this.radiusArr[saved.mapRadiusKey]) {
          this.mapRadius = this.radiusArr[saved.mapRadiusKey]
        }

        SAVEABLE_KEYS.forEach(k => {
          if (saved[k] !== undefined) this[k] = saved[k]
        })
      } catch {
        // 저장된 값이 손상된 경우 무시
      }
    },

    async addListeners () {
      this.map.addListener('click', this.mapOnClick)
      this.map.addListener('rightclick', this.removeRectangle)
    },

    async removeListeners () {
      this.map.removeListener('click', this.mapOnClick)
      this.map.removeListener('rightclick', this.removeRectangle)
    },

    async startCapture () {
      // 빠진 설정을 한 번에 알린다. 예전에는 조건마다 alert 를 하나 띄우고 바로 return 해서 처음 온 사용자가
      // 버튼을 누를 때마다 다음 alert 를 하나씩 봤다. 판정과 순서는 같고(captureCheck.js), 템플릿 주소·결과물은 안 바뀐다.
      const hasRange = !!this.rectangle
      const missing = missingCaptureSettings({
        hasRange,
        // 범위(사각형)가 없으면 좌표는 아직 없을 수 있어 읽지 않는다(예전과 같게 사각형 검사를 먼저)
        hasCoord: hasRange && !(this.isEmpty(this.coor.getX()) || this.isEmpty(this.coor.getY())),
        radius: this.mapRadius,
        baseMap: this.baseMap,
        company: this.company,
        onlyLayers: this.onlyLayers,
        layers: this.layers
      })
      if (missing.length) {
        this.trackPlace('template_blocked', { missing: missing.join(',') })
        alert(missingSettingsMessage(missing, { pressEnabled: usePressMapStore().enabled }))
        return
      }

      // 열기 시도로 센다(팝업이 막혀도). 값은 고정된 선택지만이고 좌표·주소·범위는 안 보낸다.
      // 아래 분기에서 어떤 템플릿도 안 열리는 경우(저장값이 깨진 회사 등)는 세지 않는다.
      const companies = Object.values(this.companyArr)
      if (willOpenTemplate({ company: this.company, onlyLayers: this.onlyLayers }, companies)) {
        this.trackPlace('template_open', templateOpenParams(
          { company: this.company, baseMap: this.baseMap, onlyLayers: this.onlyLayers },
          { companies, baseMaps: Object.values(this.baseMapArr) }
        ))
      }

      if (this.traceMode) {
        await this.makeTrace()
      }

      if (this.onlyLayers) {
        await this.makeLayerTemplate()
        return
      }

      if (this.company === 'kakao') {
        await this.makeKakaoTemplate()
      } else if (this.company === 'google') {
        await this.makeGoogleTemplate()
      } else if (this.company === 'naver') {
        await this.makeNaverTemplate()
      }
    },

    async makeKakaoTemplate () {
      const layer = this.layers.join(',')
      const centerLat = this.coor.getY()
      const centerLng = this.coor.getX()

      const params = new URLSearchParams({
        lat: centerLat,
        lng: centerLng,
        level: this.mapRadius.level,
        type: this.baseMap,
        layerMode: this.layerMode,
        topography: this.addTopography,
        layer
      })

      const newWindow = window.open(apiUrl + '/map/' + this.company + '?' + params.toString())

      if (!newWindow) {
        alert('새 창을 열 수 없습니다. 팝업이 차단되었을 수 있습니다.')
      }
    },

    async makeNaverTemplate () {
      const layer = this.layers.join(',')
      const centerLat = this.coor.getY()
      const centerLng = this.coor.getX()

      const params = new URLSearchParams({
        lat: centerLat,
        lng: centerLng,
        level: this.mapRadius.level,
        type: this.baseMap,
        topography: this.addTopography,
        layer
      })

      const newWindow = window.open(apiUrl + '/map/' + this.company + '?' + params.toString())

      if (!newWindow) {
        alert('새 창을 열 수 없습니다. 팝업이 차단되었을 수 있습니다.')
      }
    },

    async makeGoogleTemplate () {
      const layer = this.layers.join(',')
      const centerLat = this.coor.getY()
      const centerLng = this.coor.getX()

      const params = new URLSearchParams({
        lat: centerLat,
        lng: centerLng,
        level: this.mapRadius.level,
        type: this.baseMap,
        noLabel: this.noLabel,
        topography: this.addTopography,
        layer
      })

      const newWindow = window.open(apiUrl + '/map/' + this.company + '?' + params.toString())

      if (!newWindow) {
        alert('새 창을 열 수 없습니다. 팝업이 차단되었을 수 있습니다.')
      }
    },

    async makeLayerTemplate () {
      const layer = this.layers.join(',')
      const centerLat = this.coor.getY()
      const centerLng = this.coor.getX()

      const params = new URLSearchParams({
        lat: centerLat,
        lng: centerLng,
        level: this.mapRadius.level,
        type: this.baseMap,
        layerMode: this.layerMode,
        topography: this.addTopography,
        layer
      })

      const newWindow = window.open(apiUrl + '/map/layer?' + params.toString())

      if (!newWindow) {
        alert('새 창을 열 수 없습니다. 팝업이 차단되었을 수 있습니다.')
      }
    },

    async makeTrace () {
      const traceRec = new kakao.maps.Polygon({
        path: this.rectangle.getPath(),
        strokeWeight: 4,
        strokeColor: '#000000',
        strokeOpacity: 1,
        strokeStyle: 'shortdot',
        fillColor: '#ecf4f3',
        fillOpacity: 0.8
      })
      traceRec.setMap(this.map)
    },

    async removeRectangle () {
      if (this.rectangle != null) {
        this.rectangle.setMap(null)
        this.rectangle = null
      }
    },

    async mapOnClick (mouseEvent) {
      // 번호 핀을 누르면 카카오가 핀 클릭과 함께 지도 클릭도 낸 적이 있다(핀 몸통 위치가 범위 중심이 됐다, 2026-12-20 운영).
      // 핀·목록 줄을 누른 직후의 지도 클릭은 무시해서 검색 결과 좌표가 이긴다. 순서가 거꾸로(지도 클릭 → 핀 클릭)여도 핀이 이긴다.
      if (Date.now() - lastPickAt < PICK_GUARD_MS) {
        return
      }

      // 도시소식을 보는 동안에는 지도 클릭이 캡처 범위(분홍 사각형)를 잡지 않게 한다.
      // 라벨을 누르거나 지도를 옮기다 실수로 클릭해도 범위가 바뀌지 않아야 소식 보기에 집중할 수 있다.
      if (usePressMapStore().enabled) {
        return
      }

      // 클릭한 위도, 경도 정보를 가져옵니다
      this.setCaptureCenter(mouseEvent.latLng)
    },

    // 지도 클릭과 검색 결과 클릭이 같이 쓰는 범위 잡기: 좌표 → 주소 줄 → 변환 좌표 → 분홍 사각형.
    // 두 경로가 다르게 동작하지 않게 한 곳에 둔다.
    setCaptureCenter (latlng) {
      this.lat = latlng.getLat()
      this.lng = latlng.getLng()

      this.searchDetailAddrFromCoords(latlng, this.insertAddressStr)

      this.coor.init(this.lat, this.lng)

      this.drawCaptureArea()
    },

    // 검색 결과(목록 줄·번호 핀)를 눌렀을 때: 지도를 그 자리로 옮기고 지도를 직접 클릭한 것과 같게 범위를 잡는다.
    // 도시소식을 보는 동안에는 지도 클릭처럼 범위를 잡지 않는다.
    pickSearchResult (lat, lng, kind) {
      const latlng = new kakao.maps.LatLng(lat, lng)
      lastPickAt = Date.now()
      this.map.setCenter(latlng)
      this.trackPlace('place_pick', { kind })
      if (usePressMapStore().enabled) {
        return
      }
      this.setCaptureCenter(latlng)
    },

    // GA4. 검색어·주소·좌표는 보내지 않는다(종류와 결과만). 측정이 실패해도 검색은 그대로.
    trackPlace (name, params) {
      try {
        if (typeof window.gtag === 'function') {
          window.gtag('event', name, params)
        }
      } catch (e) {
        // 측정은 검색을 막지 않는다
      }
    },

    // 분홍 사각형 = 출력될 땅 범위(captureBounds.js). 반경이 바뀌면 다시 그린다.
    // 미리보기 지도(카카오 TM)에서 반듯한 사각형이 되도록 Rectangle(위경도 사각형) 대신 Polygon 으로 그린다.
    drawCaptureArea () {
      this.removeRectangle()

      if (this.isEmpty(this.lat) || this.isEmpty(this.lng) || this.isEmpty(this.mapRadius)) {
        return
      }

      const corners = captureCorners(this.mapRadius.level, this.lat, this.lng)
      if (!corners) {
        return
      }

      this.rectangle = new kakao.maps.Polygon({
        path: corners.map(([lat, lng]) => new kakao.maps.LatLng(lat, lng)),
        strokeWeight: 4,
        strokeColor: '#FF3DE5',
        strokeOpacity: 1,
        strokeStyle: 'shortdashdot',
        fillColor: '#FF8AEF',
        fillOpacity: 0.8
      })

      this.rectangle.setMap(this.map)
    },

    // 설정이 바뀌면 이미 잡아 둔 범위만 다시 그린다(우클릭으로 지운 범위를 되살리지 않게).
    redrawCaptureArea () {
      if (this.rectangle) {
        this.drawCaptureArea()
      }
    },

    async insertAddressStr (result, status) {
      if (status === kakao.maps.services.Status.OK) {
        this.roadAddress = result[0].road_address ? result[0].road_address.address_name : ''
        this.bunziAddress = result[0].address.address_name
      }
    },

    async changeRadius (rad, event) {
      this.mapRadius = rad
      this.redrawCaptureArea()
    },

    async changeBaseMap (map, event) {
      this.baseMap = map
    },

    async changeCompany (company, event) {
      this.company = company
    },

    async changeMapStyle (mapStyle) {
      this.currentMapStyle = mapStyle
      this.map.setMapTypeId(this.currentMapStyle)
    },

    isEmpty (input) {
      return typeof input === 'undefined' ||
        input === null ||
        input === '' ||
        input === 'null' ||
        input.length === 0 ||
        (typeof input === 'object' && !Object.keys(input).length)
    },

    // 이하 카카오 지도 api 문서 코드
    // 키워드 검색 응답. 첫 응답은 처음 검색이고, 결과 페이지를 넘기면 같은 콜백으로 응답이 다시 온다(주소 응답은 오지 않는다).
    // 순번이 지난 검색의 늦은 응답은 버린다.
    onKeywordResult (seq, search, data, status, pagination) {
      if (seq !== this.searchSeq) {
        return
      }
      const Status = kakao.maps.services.Status
      const ok = status === Status.OK
      const name = ok ? 'OK' : (status === Status.ZERO_RESULT ? 'ZERO_RESULT' : 'ERROR')
      const r = search.keyword(name, ok ? data.length : 0)
      if (ok) {
        // 정상적으로 검색이 완료됐으면 검색 목록과 마커를 표출하고 페이지 번호를 표출합니다
        this.displayPlaces(data)
        this.displayPagination(pagination)
      }
      this.finishSearch(r)
    },

    // 주소 검색 응답. 실패나 0건은 조용히 넘어간다(지도 핵심 화면이라 새로 붙인 부분이 실패해도 지금 동작이 그대로 남게).
    onAddressResult (seq, search, docs, status) {
      if (seq !== this.searchSeq) {
        return
      }
      let items = []
      try {
        items = status === kakao.maps.services.Status.OK ? addressItems(docs) : []
      } catch (e) {
        items = []
      }
      if (items.length) {
        this.displayAddresses(items)
      }
      this.finishSearch(search.address(items.length))
    },

    finishSearch (r) {
      if (r.alert === 'error') {
        alert('검색 결과 중 오류가 발생했습니다.')
      } else if (r.alert === 'none') {
        alert('검색 결과가 존재하지 않습니다.')
      }
      if (r.done) {
        this.trackPlace('place_search', { result: r.kind })
      }
    },

    // 주소 결과는 장소 목록(#placesList)과 따로 그린다. displayPlaces 가 #placesList 를 매번 비우고
    // 페이지를 넘길 때도 다시 비우기 때문에, 같은 목록에 넣으면 주소 줄이 지워진다. 핀은 찍지 않고 setBounds 에도 넣지 않는다.
    displayAddresses (items) {
      const listEl = document.getElementById('addressList')
      if (!listEl) {
        return
      }
      this.removeAllChildNods(listEl)
      const fragment = document.createDocumentFragment()
      for (const it of items) {
        const el = document.createElement('li')
        el.className = 'item'
        const info = document.createElement('div')
        info.className = 'info'
        const badge = document.createElement('span')
        badge.className = 'addr-badge'
        badge.textContent = '주소'
        const title = document.createElement('h5')
        title.textContent = it.text
        info.appendChild(badge)
        info.appendChild(title)
        if (it.sub) {
          const sub = document.createElement('span')
          sub.className = 'gray'
          sub.textContent = it.sub
          info.appendChild(sub)
        }
        el.appendChild(info)
        el.onclick = () => this.pickSearchResult(it.lat, it.lng, 'address')
        fragment.appendChild(el)
      }
      listEl.appendChild(fragment)
    },

    displayPlaces (places) {
      const listEl = document.getElementById('placesList')
      const menuEl = document.getElementById('menu_wrap')
      const fragment = document.createDocumentFragment()
      const bounds = new kakao.maps.LatLngBounds()

      // 검색 결과 목록에 추가된 항목들을 제거합니다
      this.removeAllChildNods(listEl)

      // 지도에 표시되고 있는 마커를 제거합니다
      this.removeMarker()

      for (let i = 0; i < places.length; i++) {
        // 마커를 생성하고 지도에 표시합니다
        const placePosition = new kakao.maps.LatLng(places[i].y, places[i].x)
        this.addMarker(placePosition, i)
        const itemEl = this.getListItem(i, places[i]) // 검색 결과 항목 Element를 생성합니다

        // 검색된 장소 위치를 기준으로 지도 범위를 재설정하기위해
        // LatLngBounds 객체에 좌표를 추가합니다
        bounds.extend(placePosition)

        fragment.appendChild(itemEl)
      }

      // 검색결과 항목들을 검색결과 목록 Element에 추가합니다
      listEl.appendChild(fragment)
      menuEl.scrollTop = 0

      // 검색된 장소 위치를 기준으로 지도 범위를 재설정합니다
      this.map.setBounds(bounds)
    },

    getListItem (index, places) {
      // 카카오가 준 장소 이름·주소는 textContent 로 넣는다(문자열로 HTML 에 넣지 않는다)
      const el = document.createElement('li')
      const img = document.createElement('img')
      img.className = 'markerbg'
      img.alt = ''
      img.src = numberedMarkerSrc(index + 1)
      const info = document.createElement('div')
      info.className = 'info'
      const addSpan = (text, cls) => {
        const span = document.createElement('span')
        if (cls) {
          span.className = cls
        }
        span.textContent = text
        info.appendChild(span)
      }
      const h5 = document.createElement('h5')
      h5.textContent = places.place_name
      info.appendChild(h5)

      if (places.road_address_name) {
        addSpan(places.road_address_name)
        addSpan(places.address_name, 'jibun gray')
      } else {
        addSpan(places.address_name)
      }
      addSpan(places.phone, 'tel')

      el.appendChild(img)
      el.appendChild(info)
      el.className = 'item'
      el.onclick = () => this.pickSearchResult(Number(places.y), Number(places.x), 'keyword')

      return el
    },

    addMarker (position, idx, title) {
      // 예전엔 카카오 공식 장소 검색 예제의 번호 마커 스프라이트(t1.daumcdn.net/.../marker_number_blue.png)를 썼다.
      // 2026-11 카카오가 SDK 외 리소스 직접 호출·저장을 제한한다고 공지해서, 예제 이미지도 쓰지 않고 직접 그린 SVG 로 바꿨다.
      const markerImage = new kakao.maps.MarkerImage(
        numberedMarkerSrc(idx + 1),
        new kakao.maps.Size(30, 40),
        { offset: new kakao.maps.Point(15, 40) } // 핀 끝이 좌표에 오게
      )
      // 마커도 markRaw 로 만든다(위 init 의 지도와 같은 이유). this.markers 는 Pinia 상태라 그냥 push 하면 꺼낼 때 반응형
      // 프록시가 되고, 프록시로 setMap(null) 하면 카카오 내부가 그 마커를 못 알아봐 핀이 안 지워지고 이벤트가 꼬인다.
      // 2026-12-20 운영에서 두 번째 검색부터 `Cannot read properties of null (reading 'b')` 가 났고 이전 핀이 남았다.
      const marker = markRaw(new kakao.maps.Marker({
        position, // 마커의 위치
        image: markerImage,
        clickable: true // 핀을 눌러도 클릭이 지도로 새지 않고, 그 자리로 범위를 잡는다
      }))
      kakao.maps.event.addListener(marker, 'click', () => {
        this.pickSearchResult(position.getLat(), position.getLng(), 'keyword')
      })

      marker.setMap(this.map) // 지도 위에 마커를 표출합니다
      this.markers.push(marker) // 배열에 생성된 마커를 추가합니다

      return marker
    },

    searchPlaces () {
      const keyword = document.getElementById('keyword').value

      if (!keyword.replace(/^\s+|\s+$/g, '')) {
        alert('키워드를 입력해주세요!')
        return false
      }

      // 새 검색: 순번을 올려 지난 검색의 늦은 응답을 버리고, 두 목록·핀·페이지 번호를 비운다.
      // (키워드가 0건이면 예전에는 알림만 뜨고 지난 목록이 그대로 남았다)
      const seq = ++this.searchSeq
      this.removeMarker()
      for (const id of ['placesList', 'addressList', 'pagination']) {
        const el = document.getElementById(id)
        if (el) {
          this.removeAllChildNods(el)
        }
      }

      const search = newSearch()
      this.ps.keywordSearch(keyword, (data, status, pagination) => {
        this.onKeywordResult(seq, search, data, status, pagination)
      })
      // 주소 검색은 같은 SDK services 라이브러리 안에 있다. 어떤 이유로 부르다 던져도 키워드 검색은 이미 나갔다.
      try {
        this.geocoder.addressSearch(keyword, (docs, status) => {
          this.onAddressResult(seq, search, docs, status)
        })
      } catch (e) {
        this.onAddressResult(seq, search, [], 'ERROR')
      }
    },

    removeAllChildNods (el) {
      while (el.hasChildNodes()) {
        el.removeChild(el.lastChild)
      }
    },

    displayPagination (pagination) {
      const paginationEl = document.getElementById('pagination')
      const fragment = document.createDocumentFragment()
      let i

      // 기존에 추가된 페이지번호를 삭제합니다
      while (paginationEl.hasChildNodes()) {
        paginationEl.removeChild(paginationEl.lastChild)
      }

      for (i = 1; i <= pagination.last; i++) {
        const el = document.createElement('a')
        el.href = '#'
        el.innerHTML = i

        if (i === pagination.current) {
          el.className = 'on'
        } else {
          el.onclick = (function (i) {
            return function () {
              pagination.gotoPage(i)
            }
          })(i)
        }

        fragment.appendChild(el)
      }
      paginationEl.appendChild(fragment)
    },

    removeMarker () {
      for (let i = 0; i < this.markers.length; i++) {
        this.markers[i].setMap(null)
      }
      this.markers = []
    },

    searchAddrFromCoords (coords, callback) {
      // 좌표로 행정동 주소 정보를 요청합니다
      this.geocoder.coord2RegionCode(coords.getLng(), coords.getLat(), callback)
    },

    searchDetailAddrFromCoords (coords, callback) {
      // 좌표로 법정동 상세 주소 정보를 요청합니다
      this.geocoder.coord2Address(coords.getLng(), coords.getLat(), callback)
    }

  }
})
