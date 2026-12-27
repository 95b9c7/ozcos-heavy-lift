#!/bin/sh
# Runs the three player profiles in parallel.
for p in casual regular sharp; do npx tsx tools/simulate.ts "${1:-150}" "${2:-5}" $p > "${TMPDIR:-/tmp}/gy-$p.txt" & done
wait
for p in casual regular sharp; do cat "${TMPDIR:-/tmp}/gy-$p.txt"; done
