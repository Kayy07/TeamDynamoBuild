set -euo pipefail

DIR="${1:-report}"
NAME="${2:-main}"
PDF="$DIR/$NAME.pdf"
LOG="$DIR/$NAME.log"
fail=0

if [[ -s "$PDF" ]]; then
  echo "PASS: $PDF exists ($(stat -c%s "$PDF") bytes)"
else
  echo "FAIL: $PDF is missing or empty"; fail=1
fi

if [[ -f "$LOG" ]]; then
  if grep -qE "undefined references|Reference .* undefined|Citation .* undefined" "$LOG"; then
    echo "FAIL: undefined references or citations found in $LOG"
    # log errors
    grep -E -A1 "Warning: (Reference|Citation)" "$LOG" | head -n 40 || true
    fail=1
  else
    echo "PASS: no undefined references or citations"
  fi
fi

exit $fail