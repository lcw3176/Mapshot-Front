#!/bin/bash
# PreToolUse(Bash) 훅: `gh pr create` 에 기획 반영이 빠지면 막는다.
# 규칙: mapshot-planning:rules/common-rules.md 2번, rules/work-report.md
# PR 본문(명령 안의 -b/--body/heredoc, 또는 -F/--body-file 파일)에
#   'mapshot-planning'(기획 문서 경로나 planning PR 링크) 또는 '기획: 해당 없음' 이 있어야 통과.
input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')
case "$cmd" in *"gh pr create"*) ;; *) exit 0 ;; esac

cwd=$(printf '%s' "$input" | jq -r '.cwd // empty')
[ -n "$cwd" ] && cd "$cwd" 2>/dev/null

body="$cmd"
file=$(printf '%s' "$cmd" | grep -oE -- '(-F|--body-file)[ =]+[^ ;|&]+' | head -1 | sed -E 's/^(-F|--body-file)[ =]+//' | tr -d "'\"")
if [ -n "$file" ] && [ "$file" != "-" ] && [ -f "$file" ]; then
  body="$body
$(cat "$file")"
fi

if printf '%s' "$body" | grep -qE 'mapshot-planning|기획: *해당 없음'; then
  exit 0
fi

cat >&2 <<'MSG'
[guard-pr-planning] PR 을 만들기 전에 기획 반영이 필요하다.
1. mapshot-planning 에서 해당 기획 문서(plans/<기획>/README.md 의 상태·관련 PR·결정, 루트 README 표)를 고치고 PR 을 올린다.
   그 PR 본문은 rules/work-report.md 형식(한 일 → 결과 → 남은 일·레포별 머지 순서·운영자가 할 일)으로 쓴다.
2. 이 PR 본문에 기획 문서 경로나 planning PR 링크(mapshot-planning ...)를 적고 다시 만든다.
기획을 고칠 게 없는 작은 수정이면 본문에 '기획: 해당 없음' 을 적는다.
MSG
exit 2
