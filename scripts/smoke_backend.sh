#!/usr/bin/env bash
# Phase 0 Backend Smoke Test
# Usage: bash scripts/smoke_backend.sh
set -e

PORT=${1:-18080}
DATA_DIR=$(mktemp -d)
trap "rm -rf $DATA_DIR" EXIT

echo "=== Research Pet Backend Smoke Test ==="
echo "Port: $PORT"
echo "Data dir: $DATA_DIR"

cd apps/backend
RP_APP_ENV=test RP_APP_DATA_DIR="$DATA_DIR" python -m uvicorn research_pet.main:app --host 127.0.0.1 --port "$PORT" &
PID=$!
sleep 2

echo ""
echo "--- Health Live ---"
curl -s "http://127.0.0.1:$PORT/api/health/live" | python -m json.tool

echo ""
echo "--- Health Ready ---"
curl -s "http://127.0.0.1:$PORT/api/health/ready" | python -m json.tool

echo ""
echo "--- Config Status ---"
curl -s "http://127.0.0.1:$PORT/api/config/status" | python -m json.tool

echo ""
echo "--- Running Tests ---"
python -m pytest tests/test_health.py tests/test_config.py -v

kill $PID 2>/dev/null
echo ""
echo "=== Smoke test complete ==="
