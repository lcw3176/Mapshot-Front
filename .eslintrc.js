// lint 설정. mapshot-planning 의 rules/front-code.md·common-rules.md 에 말로만 있던 규칙 중
// 기계로 잡을 수 있는 것을 여기서 강제한다. 규칙을 더하거나 빼면 그 문서의 '강제' 표시도 같이 고친다.
// 배경: mapshot-planning:decisions/2026-12-13-agent-harness.md
module.exports = {
  root: true,
  env: {
    node: true,
    browser: true
  },
  // 카카오맵 SDK 는 public/index.html 에서 전역으로 로드한다(front-code.md 6번)
  globals: {
    kakao: 'readonly'
  },
  extends: [
    'plugin:vue/vue3-essential',
    '@vue/standard'
  ],
  parserOptions: {
    parser: '@babel/eslint-parser'
  },
  rules: {
    // 지도 SDK 내부 리소스(타일·스프라이트·예제 이미지) 주소를 코드에 쓰지 않는다.
    // 2026-11 카카오가 SDK 밖 리소스 직접 호출·저장을 제한했다(decisions/2026-11-25-map-sdk-resources.md).
    // SDK 로더 자체는 public/index.html 에만 있고, 그 파일은 lint 대상이 아니다.
    'no-restricted-syntax': ['error',
      {
        selector: 'Literal[value=/daumcdn\\.net|map\\.pstatic\\.net|maps\\.gstatic\\.com|mts\\.daumcdn/]',
        message: '지도 SDK 내부 리소스 주소를 직접 쓰지 않는다. 아이콘·마커는 직접 그린다 (common-rules 4-1).'
      },
      {
        selector: 'TemplateElement[value.raw=/daumcdn\\.net|map\\.pstatic\\.net|maps\\.gstatic\\.com/]',
        message: '지도 SDK 내부 리소스 주소를 직접 쓰지 않는다. 아이콘·마커는 직접 그린다 (common-rules 4-1).'
      },
      {
        // 광고 자동 새로고침 금지(애드센스 정책). push 는 AdSlot 한 곳에서만, 마운트 때 한 번.
        selector: 'MemberExpression[property.name="adsbygoogle"]',
        message: '애드센스 push 는 components/ads/AdSlot.vue 에서만 한다. 광고 새로고침은 정책 위반 (common-rules 3).'
      },
      {
        selector: 'MemberExpression[object.property.name="$route"][property.name="params"]',
        message: '경로 값은 라우터 props: true 로 받는다. $route.params 를 직접 읽지 않는다 (front-code 3).'
      }
    ],
    'vue/no-restricted-syntax': ['error',
      {
        // 재마운트 = 새 광고 요청 → 같은 <ins> 두 번 push 에러, 사실상 새로고침이 된다.
        // 첫 진입 때 한 번 정하는 바깥 div 의 v-if(leftAd 등)는 허용한다.
        selector: 'VElement[rawName=/^(AdSlot|ad-slot)$/] > VStartTag > VAttribute[directive=true][key.name.name=/^(if|else-if|else)$/]',
        message: 'AdSlot 은 v-if 가 아니라 v-show 로 숨긴다 (common-rules 3, AdSlot.vue 주석).'
      },
      {
        selector: 'MemberExpression[object.name="$route"][property.name="params"]',
        message: '경로 값은 라우터 props: true 로 받는다. $route.params 를 직접 읽지 않는다 (front-code 3).'
      }
    ],
    // 한글 폰트에 기울인 글꼴이 없어 글자가 겹쳐 보인다. 강조는 <strong> 만 (front-code 5).
    'vue/no-restricted-html-elements': ['error',
      { element: 'em', message: '기울임은 쓰지 않는다. 강조는 <strong> 만 (front-code 5).' },
      { element: 'i', message: '기울임은 쓰지 않는다. 강조는 <strong> 만 (front-code 5).' }
    ]
  },
  overrides: [
    {
      // 화면·조각은 API 를 직접 부르지 않는다. 호출은 store/ 에 둔다 (front-code 2).
      files: ['src/components/**/*.{js,vue}', 'src/views/**/*.{js,vue}'],
      rules: {
        'no-restricted-imports': ['error', {
          paths: [{ name: 'axios', message: 'API 호출은 store/<기능>.js 에 두고 액션으로 부른다 (front-code 2).' }]
        }]
      }
    },
    {
      files: ['src/components/ads/AdSlot.vue'],
      rules: {
        'no-restricted-syntax': 'off'
      }
    }
  ]
}
