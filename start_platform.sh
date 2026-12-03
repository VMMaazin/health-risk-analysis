#!/bin/bash
# Start Platform: Launches HiveServer2 and Flask Backend Application

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BIN="$PROJECT_DIR/.venv/bin/python"
BACKEND_PID_FILE="$PROJECT_DIR/backend/backend.pid"

echo "================================================================="
echo "Starting Big Data Health Analytics & ML Platform"
echo "================================================================="

# 1. Verify HDFS is accessible
echo "[1/3] Checking HDFS connectivity..."
if ! hdfs dfs -test -e /health-analytics/models/health_risk_random_forest 2>/dev/null; then
    echo "Warning: Model not found at /health-analytics/models/health_risk_random_forest. Make sure Hadoop NameNode is running."
else
    echo "  HDFS is accessible and Random Forest model is verified."
fi

# 2. Check / Start HiveServer2
echo "[2/3] Checking HiveServer2 daemon..."
if ss -tulpn 2>/dev/null | grep -q ":10000 "; then
    echo "  HiveServer2 is already running and listening on port 10000."
else
    echo "  Starting HiveServer2 via isolated Java 17 configuration..."
    "$PROJECT_DIR/hive/start_hiveserver2.sh"
fi

# 3. Start Flask Backend
echo "[3/3] Starting Flask Application & Dashboard on port 5000..."
if [ -f "$BACKEND_PID_FILE" ]; then
    OLD_PID=$(cat "$BACKEND_PID_FILE")
    if kill -0 "$OLD_PID" 2>/dev/null; then
        echo "  Flask backend is already running (PID $OLD_PID)."
    else
        rm -f "$BACKEND_PID_FILE"
    fi
fi

if [ ! -f "$BACKEND_PID_FILE" ]; then
    setsid "$PYTHON_BIN" "$PROJECT_DIR/backend/app.py" </dev/null > "$PROJECT_DIR/backend/backend.out" 2>&1 &
    APP_PID=$!
    echo $APP_PID > "$BACKEND_PID_FILE"
    echo "  Backend launched with PID $APP_PID. Waiting for port 5000..."

    for i in {1..30}; do
        if ss -tulpn 2>/dev/null | grep -q ":5000 "; then
            echo "  Flask Backend is listening on port 5000."
            break
        fi
        sleep 1
    done
fi

echo "================================================================="
echo "Platform is READY!"
echo "Access Dashboard at: http://localhost:5000"
echo "Health Endpoint:     http://localhost:5000/health"
echo "================================================================="
