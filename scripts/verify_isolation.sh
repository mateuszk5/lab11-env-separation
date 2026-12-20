#!/usr/bin/env bash
set -euo pipefail

TEST_URL="${TEST_URL:-http://localhost:5001}"
PROD_URL="${PROD_URL:-http://localhost:5002}"

echo "=== 1. Sprawdzanie /health obu środowisk ==="
curl -fsS "${TEST_URL}/health" && echo ""
curl -fsS "${PROD_URL}/health" && echo ""

echo "=== 2. Pobranie stanu początkowego bazy PRODUCTION ==="
PROD_BEFORE=$(curl -fsS "${PROD_URL}/api/orders" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.count);")
echo "PROD orders before: ${PROD_BEFORE}"

echo "=== 3. Dodanie rekordu testowego wyłącznie w środowisku TEST ==="
curl -fsS -X POST "${TEST_URL}/api/orders" \
  -H "Content-Type: application/json" \
  -d '{"item":"Test Isolation Item","amount":123.45}' && echo ""

TEST_AFTER=$(curl -fsS "${TEST_URL}/api/orders" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.count);")
PROD_AFTER=$(curl -fsS "${PROD_URL}/api/orders" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.count);")

echo "TEST orders after: ${TEST_AFTER}"
echo "PROD orders after: ${PROD_AFTER}"

if [ "${PROD_BEFORE}" != "${PROD_AFTER}" ]; then
  echo "ERROR: Środowisko testowe wpłynęło na dane produkcyjne!"
  exit 1
fi

echo "SUCCESS: Środowisko testowe i produkcyjne są w pełni odizolowane."
