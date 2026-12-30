#!/usr/bin/env bash
# Checks that every chart has a README with the required headings, in order.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

required="Source
Quick start
Dependencies
Argo CD
Overriding dependencies
Must change
Could change"

failed=0
fail() { echo "::error file=$1::$2"; failed=1; }

for chart in charts/*/; do
  readme="${chart}README.md"
  if [ ! -f "$readme" ]; then
    fail "${chart}Chart.yaml" "$readme is missing"
    continue
  fi

  # Mask fenced code blocks, so comments in examples don't count as headings
  text=$(awk '/^```/ { code = !code; print "code"; next } { print code ? "code" : $0 }' "$readme")

  grep -q '^# ' <<<"$text" || fail "$readme" "$readme has no '# <name>' title"

  found=$(sed -n 's/^## //p' <<<"$text" | head -n 7)
  if [ "$found" != "$required" ]; then
    fail "$readme" "$readme must start with these ## headings in order: $(paste -sd, - <<<"$required")"
  fi

  empty=$(awk '
    /^## / { if (name != "" && !body) print name; name = substr($0, 4); body = 0; next }
    NF { body = 1 }
    END { if (name != "" && !body) print name }
  ' <<<"$text")
  [ -z "$empty" ] || fail "$readme" "$readme has empty sections: $(paste -sd, - <<<"$empty")"
done

[ "$failed" -eq 0 ] && echo "All chart READMEs have the required structure"
exit "$failed"
