#!/usr/bin/env bash
# Ask for body weight and write profile.md. Leaves an existing profile.md alone.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f profile.md ]; then
  echo "profile.md already exists. Keeping it."
  exit 0
fi

while true; do
  read -r -p "Your body weight (kg, or add 'lb', e.g. 75 or 165 lb): " answer
  kg=$(echo "$answer" | awk '
    {
      s = tolower($0); gsub(/[[:space:]]/, "", s)
      lb = (s ~ /(lb|lbs|pound|pounds)$/)
      sub(/[a-z]+$/, "", s)
      if (s !~ /^[0-9]+(\.[0-9]+)?$/) exit 1
      w = s + 0
      if (lb) w = w * 0.45359237
      if (w < 25 || w > 350) exit 1
      printf "%.1f", w
    }') && break
  echo "Please type a number, like 75 or 165 lb."
done

bmr=$(awk -v w="$kg" 'BEGIN { printf "%d", w * 24 + 0.5 }')
today=$(date +%Y-%m-%d)

cat > profile.md <<PROFILE
# Profile

- Body weight: $kg kg (user, $today)
- BMR: $bmr kcal/day ($today; estimate = 24 kcal per kg per day. Replace it if you know your real BMR)

Used for exercise conversions only (e.g. subtracting resting burn from cycling kJ).
Update this file when the user gives new values; keep the date.
PROFILE

echo "Saved profile.md: $kg kg, BMR about $bmr kcal/day."
