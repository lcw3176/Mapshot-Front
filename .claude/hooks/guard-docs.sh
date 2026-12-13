#!/bin/bash
# PreToolUse 훅: 기획·결정·설계 문서를 코드 레포에 만들지 못하게 막는다.
# 규칙: mapshot-planning:rules/common-rules.md 1번 (문서는 mapshot-planning 에만)
input=$(cat)
path=$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty')
[ -z "$path" ] && exit 0
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
rel=${path#"$root"/}
[ "$rel" = "$path" ] && exit 0   # 레포 밖 파일은 상관없다

case "$rel" in
  README.md|CLAUDE.md|.claude/*|node_modules/*) exit 0 ;;
  docs/*|*DECISION*|*decision*|*.md)
    echo "[guard-docs] '$rel' 은 만들 수 없다. 기획·결정·설계 메모는 mapshot-planning 레포에 쓴다 (plans/<기획>/README.md 의 '결정' 절, 또는 decisions/YYYY-MM-DD-주제.md)." >&2
    exit 2 ;;
esac
exit 0
