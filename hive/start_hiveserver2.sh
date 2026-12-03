#!/bin/bash
# Start HiveServer2 with isolated Java 17 environment

export JAVA_HOME=/opt/java/jdk-17.0.20.1+1
export PATH=$JAVA_HOME/bin:$PATH
export LANG=en_US.UTF-8
export HADOOP_HOME=/usr/local/hadoop
export HADOOP_CONF_DIR=$HADOOP_HOME/etc/hadoop
export HIVE_HOME=/home/maazin/apache-hive-4.1.0-bin
export HIVE_CONF_DIR=$HIVE_HOME/conf
export HADOOP_OS_TYPE=$(uname -s)
export HADOOP_ENV_PROCESSED=true

LOG_DIR="/home/maazin/BigDataHealthAnalytics/hive"
PID_FILE="$LOG_DIR/hiveserver2.pid"

if [ -f "$PID_FILE" ]; then
    PID=$(cat "$PID_FILE")
    if kill -0 "$PID" 2>/dev/null; then
        echo "HiveServer2 is already running (PID $PID)."
        exit 0
    else
        rm -f "$PID_FILE"
    fi
fi

echo "Starting HiveServer2..."
nohup "$HIVE_HOME/bin/hiveserver2" > "$LOG_DIR/hiveserver2.out" 2>&1 &
HS2_PID=$!
echo $HS2_PID > "$PID_FILE"
echo "HiveServer2 started with PID $HS2_PID. Waiting for port 10000 to open..."

for i in {1..30}; do
    if ss -tulpn 2>/dev/null | grep -q ":10000 "; then
        echo "HiveServer2 is listening on port 10000."
        exit 0
    fi
    sleep 2
done

echo "Warning: HiveServer2 did not start listening on port 10000 within 60s. Check $LOG_DIR/hiveserver2.out"
exit 1
