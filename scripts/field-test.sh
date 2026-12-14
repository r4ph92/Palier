#!/usr/bin/env bash
# Field test on a hotspot: the API and Metro listen on the laptop's hotspot address so the test phones reach both.
# Usage: npm run field-test [-- <address>]. The database must be up, migrated and seeded first.
set -euo pipefail
cd "$(dirname "$0")/.."

address="${1:-$(ipconfig getifaddr en0 || true)}"
if [ -z "$address" ]; then
  echo "No Wi-Fi address: join the hotspot first, or pass the laptop's address." >&2
  exit 1
fi

echo "Phones reach the API at  http://$address:3000"
echo "Gate console (any phone) http://$address:3000/demo/console"

HOST=0.0.0.0 PAYMENTS_SIMULATION=success WEB_ORIGIN="http://$address:3000" npm run start --workspace @palier/api &
api_process=$!
trap 'kill "$api_process"' EXIT

# Test sign-in answers only the laptop itself, so the phones hide it and sign in with Apple or Google.
cd apps/mobile
EXPO_PUBLIC_API_URL="http://$address:3000" EXPO_PUBLIC_TEST_SIGN_IN=false REACT_NATIVE_PACKAGER_HOSTNAME="$address" \
  npx expo start --dev-client --port 8081
