# Mapshot-Front 작업 가이드

기획·결정·공통 규칙은 이 레포에 두지 않는다. **[mapshot-planning](https://github.com/lcw3176/mapshot-planning)** 에 있다.

## 작업 순서

1. 시작 전에 mapshot-planning 에서 확인한다.
   - `rules/common-rules.md`: 두 레포 공통 규칙(광고 정책, 외부 데이터, 위치정보 등)
   - `rules/front-code.md`: 이 레포의 코드 규약(폴더 구조, Pinia 상태 관리, 컴포넌트·라우터, 스타일). 코드를 고치기 전에 읽는다.
   - `architecture/overview.md`: 전체 구성
   - `plans/<기획 폴더>/`: 지금 하는 기능의 기획서. 없으면 새 기능은 기획 폴더부터 만든다.
2. 이 레포에서는 코드만 고친다. 기획서·결정 기록·설계 메모를 `docs/` 나 루트에 새로 만들지 않는다.
3. 작업하면서 무언가를 정했으면 mapshot-planning 에 남긴다.
   - 그 기획 안의 결정이면 `plans/<기획>/README.md` 의 '결정' 절
   - 다른 기획에도 영향을 주면 `decisions/YYYY-MM-DD-주제.md`
4. PR 본문에는 무엇을 왜 바꿨는지와 화면을 쓰고, 상세 기획은 mapshot-planning 링크로 건다.

## 이 레포에서 알아둘 것

- 브랜치: `feat/*` → `master`
- 로컬 실행: `npm run serve` (8081). `/map`, `/news`, `/notice`, `/post`, `/admin` 은 `localhost:8080`(API)로 프록시된다(`vue.config.js`).
- `public/index.html` 에 전역 `* { font-size: calc(1rem * var(--scale-factor)) }` 규칙이 있어 글자 크기가 상속되지 않는다. 컴포넌트에서 글자 요소마다 크기를 직접 준다.
- 카카오맵 오버레이처럼 `#map` 안에 그려지는 요소는 scoped 스타일이 닿지 않는다. `src/assets/css/map.css` 에 `.map_wrap #map ...` 접두로 쓴다.
- 광고(`AdSlot`)는 숨겼다 보였다 할 때 `v-if` 가 아니라 `v-show` 로 감싼다. 이유는 `AdSlot.vue` 주석과 공통 규칙 참고.

## 자동 검사 (말 대신 장치)

- `npx vue-cli-service lint --no-fix` 가 돈다. 규칙 문서의 금지 사항(지도 SDK 리소스 주소, AdSlot `v-if`, 애드센스 push 위치, `$route.params`, 컴포넌트의 axios, 기울임 태그)은 `.eslintrc.js` 가 잡는다. 규칙마다 근거 문서를 주석으로 달았다.
  - `npm run lint` 는 자동 수정까지 한다. 검사만 할 때는 `--no-fix`.
- Claude Code 훅(`.claude/settings.json`)
  - 작업을 끝내기 전(Stop): `src` 등이 바뀌었으면 lint 와 build 를 돌리고, 실패하면 끝내지 못한다.
  - 파일 쓰기 전(PreToolUse): `docs/`, `DECISION*`, 루트 `*.md` 를 새로 만들면 막는다. 문서는 mapshot-planning 에.
  - PR 만들기 전(PreToolUse, `gh pr create`): 본문에 `mapshot-planning`(기획 문서 경로·planning PR 링크)도 `기획: 해당 없음` 도 없으면 막는다. 보고 형식은 `mapshot-planning:rules/work-report.md`.
- PR 마다 GitHub Actions `lint-build` 가 같은 검사를 돈다.
