#!/usr/bin/env bash
# Phase 0 Frontend Smoke Test
# Usage: bash scripts/smoke_frontend.sh
set -e

echo "=== Research Pet Frontend Smoke Test ==="

cd apps/desktop

echo ""
echo "--- TypeScript Check ---"
npx tsc --noEmit

echo ""
echo "--- Frontend Tests ---"
npx vitest --run

echo ""
echo "--- Production Build ---"
npx vite build

echo ""
echo "=== Frontend smoke test complete ==="
