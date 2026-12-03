#!/bin/bash
# Stop Platform: Stops Flask Backend and HiveServer2

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PID_FILE="$PROJECT_DIR/backend/backend.pid"

echo "Stopping Big Data Health Analytics & ML Platform..."

# 1. Stop Flask backend
if [ -f "$BACKEND_PID_FILE" ]; then
    PID=$(cat "$BACKEND_PID_FILE")
    if kill -0 "$PID" 2>/dev/null; then
        echo "Stopping Flask Backend (PID $PID)..."
        kill "$PID" 2>/dev/null || true
        sleep 1
    fi
    rm -f "$BACKEND_PID_FILE"
fi

# Stop any dangling process on port 5000
P5000=$(lsof -ti :5000 2>/dev/null || true)
if [ -n "$P5000" ]; then
    echo "Terminating process on port 5000 (PID $P5000)..."
    kill -9 $P5000 2>/dev/null || true
fi

# 2. Stop HiveServer2
"$PROJECT_DIR/hive/stop_hiveserver2.sh"

echo "Platform stopped."
