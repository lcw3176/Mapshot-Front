// 템플릿 제작 버튼(map.js startCapture)의 검증. 지금 if 문 여섯 개를 그대로 옮긴 순수 함수라 node 로 테스트한다.
// 기획: mapshot-planning plans/2026-12-template-missing-settings/README.md
//
// 함정
// - 판정(무엇이 비었나)과 순서는 예전 alert 여섯 개와 같다. 달라진 것은 첫 번째에서 멈추지 않고 모두 모은다는 것뿐이다.
//   이 함수는 지도 캡처 결과물과 템플릿 주소에 넘기는 값을 만들지 않는다(constraints 12번).
// - isEmpty 는 map.js 의 isEmpty 와 같은 판정이다('null' 문자열도 빈 값). localStorage 에서 온 값이 깨져도 같게 읽는다.
// - GA4 로 보내는 값은 고정된 선택지만이다(좌표·주소·범위는 안 보낸다). localStorage 에 아무 값이나 들어올 수 있어
//   선택지 밖의 값은 'other', 비었으면 'none' 으로 바꾼다.

export function isEmpty (input) {
  return typeof input === 'undefined' ||
    input === null ||
    input === '' ||
    input === 'null' ||
    input.length === 0 ||
    (typeof input === 'object' && !Object.keys(input).length)
}

/**
 * 빠진 설정의 키를 예전 alert 순서대로. 아무것도 안 빠졌으면 빈 배열.
 *  range    : 캡처 범위(분홍 사각형)나 좌표가 없다 — 사용자에게는 같은 일(지도 클릭)이라 하나로 묶는다
 *  radius   : 반경
 *  baseMap  : 지도 종류
 *  company  : 출력 회사(레이어만 출력일 때는 묻지 않는다)
 *  layers   : 레이어(레이어만 출력일 때만 묻는다)
 */
export function missingCaptureSettings ({ hasRange, hasCoord, radius, baseMap, company, onlyLayers, layers }) {
  const missing = []
  if (!hasRange || !hasCoord) missing.push('range')
  if (isEmpty(radius)) missing.push('radius')
  if (isEmpty(baseMap)) missing.push('baseMap')
  if (isEmpty(company) && !onlyLayers) missing.push('company')
  if (onlyLayers && isEmpty(layers)) missing.push('layers')
  return missing
}

const LABELS = {
  range: '지도를 클릭해 분홍 범위 잡기',
  radius: '반경 고르기',
  baseMap: '지도 종류 고르기',
  company: '출력 회사 고르기',
  layers: '레이어 고르기'
}

/** 알림 문구. 도시소식이 켜져 있으면 지도 클릭이 범위를 잡지 않으므로 그 이유를 알려 준다 */
export function missingSettingsMessage (missing, { pressEnabled } = {}) {
  const lines = missing.map(k => {
    if (k === 'range' && pressEnabled) return '도시소식을 끄고 지도를 클릭해 분홍 범위 잡기'
    return LABELS[k] || k
  })
  return ['템플릿을 만들려면 먼저', ...lines.map(l => '· ' + l)].join('\n')
}

/** 고정 선택지 안의 값만 그대로, 비었으면 'none', 그 밖이면 'other' */
export function choice (value, allowed) {
  if (isEmpty(value)) return 'none'
  return allowed.includes(value) ? value : 'other'
}

/** GA4 template_open 값: { company, base_map, only_layers } — 선택지 값만 */
export function templateOpenParams ({ company, baseMap, onlyLayers }, { companies, baseMaps }) {
  return {
    company: choice(company, companies),
    base_map: choice(baseMap, baseMaps),
    only_layers: !!onlyLayers
  }
}

/** 이 설정이면 make*Template 이 실제로 불리는가(startCapture 의 마지막 분기와 같은 조건) */
export function willOpenTemplate ({ company, onlyLayers }, companies) {
  return !!onlyLayers || companies.includes(company)
}
