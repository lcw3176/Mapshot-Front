#!/bin/bash
# Stop 훅: 에이전트가 작업을 끝내기 전에 lint 와 build 가 통과해야 한다.
# 실패하면 exit 2 로 멈춤을 막고 오류를 에이전트에게 돌려준다.
# 배경: mapshot-planning:decisions/2026-12-13-agent-harness.md
set -u
input=$(cat)
cd "$(git rev-parse --show-toplevel)" || exit 0

# 코드가 안 바뀐 턴(질문·조사만 한 경우)은 검사하지 않는다.
if [ -z "$(git status --porcelain -- src public package.json vue.config.js .eslintrc.js)" ]; then
  exit 0
fi

# 같은 실패로 무한히 붙잡지 않게, 한 세션에서 3번까지만 막는다. 그 뒤엔 사람에게 넘긴다.
session=$(printf '%s' "$input" | jq -r '.session_id // "x"')
counter="${TMPDIR:-/tmp}/mapshot-front-stop-$session"
n=$(cat "$counter" 2>/dev/null || echo 0)

out=$(npx vue-cli-service lint --no-fix 2>&1)
if [ $? -ne 0 ] || printf '%s' "$out" | grep -qE '[0-9]+ errors?'; then
  stage=lint
else
  out=$(npm run build 2>&1)
  if [ $? -ne 0 ]; then stage=build; else rm -f "$counter"; exit 0; fi
fi

if [ "$n" -ge 3 ]; then
  echo "[verify-on-stop] $stage 가 3번 연속 실패해 더 막지 않는다. 사람에게 실패 내용을 보고할 것." >&2
  rm -f "$counter"
  exit 0
fi
echo $((n + 1)) > "$counter"
{
  echo "[verify-on-stop] $stage 실패. 고친 뒤 끝낼 것 (규칙 근거는 .eslintrc.js 주석)."
  printf '%s\n' "$out" | grep -vE 'browserslist|caniuse|update-db|^\s*$' | tail -40
} >&2
exit 2
