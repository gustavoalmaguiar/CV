#!/bin/sh
# After an edit under site/, run the one-second static check and hand any failure back to the agent.
f=$(sed -n 's/.*"file_path"[: ]*"\([^"]*\)".*/\1/p' | head -1)
case "$f" in */site/*) cd "$CLAUDE_PROJECT_DIR" && out=$(node tools/test/check.mjs 2>&1) || { echo "$out" >&2; exit 2; } ;; esac
exit 0
