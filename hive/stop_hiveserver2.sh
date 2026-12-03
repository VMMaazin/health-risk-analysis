#!/bin/bash
# Stop HiveServer2

LOG_DIR="/home/maazin/BigDataHealthAnalytics/hive"
PID_FILE="$LOG_DIR/hiveserver2.pid"

if [ -f "$PID_FILE" ]; then
    PID=$(cat "$PID_FILE")
    if kill -0 "$PID" 2>/dev/null; then
        echo "Stopping HiveServer2 (PID $PID)..."
        kill "$PID"
        for i in {1..15}; do
            if ! kill -0 "$PID" 2>/dev/null; then
                echo "HiveServer2 stopped."
                rm -f "$PID_FILE"
                exit 0
            fi
            sleep 1
        done
        echo "Force killing HiveServer2..."
        kill -9 "$PID" 2>/dev/null
        rm -f "$PID_FILE"
        exit 0
    fi
fi

# Fallback: check any remaining process on port 10000 or matching HiveServer2
PIDS=$(pgrep -f "HiveServer2")
if [ -n "$PIDS" ]; then
    echo "Killing HiveServer2 processes: $PIDS"
    kill $PIDS 2>/dev/null
    sleep 2
    kill -9 $PIDS 2>/dev/null
fi
rm -f "$PID_FILE" /home/maazin/apache-hive-4.1.0-bin/conf/hiveserver2.pid
echo "HiveServer2 stopped."
