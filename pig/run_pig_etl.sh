#!/bin/bash
# Runner script for Pig ETL Workflow

set -e

PIG_BIN="/home/maazin/pig-0.17.0/bin/pig"
PIG_SCRIPT="/home/maazin/BigDataHealthAnalytics/pig/health_risk_etl.pig"
OUTPUT_HDFS="/health-analytics/pig_output/risk_aggregates"

echo "=== Apache Pig ETL Execution ==="
echo "Input: hdfs://localhost:9000/health-analytics/raw/maternal_health_risk.csv"
echo "Output: hdfs://localhost:9000$OUTPUT_HDFS"

# Clean up previous target directory safely in HDFS
hdfs dfs -rm -r -f "$OUTPUT_HDFS" 2>/dev/null || true

START_TIME=$(date +%s%N)

"$PIG_BIN" -x local -f "$PIG_SCRIPT" -param OUTPUT_PATH="hdfs://localhost:9000$OUTPUT_HDFS"

END_TIME=$(date +%s%N)
DURATION_MS=$(( (END_TIME - START_TIME) / 1000000 ))
DURATION_SEC=$(echo "scale=3; $DURATION_MS / 1000" | bc 2>/dev/null || awk "BEGIN {print $DURATION_MS/1000}")

echo "=== Pig ETL Workflow Completed ==="
echo "Execution Time: ${DURATION_SEC}s (${DURATION_MS} ms)"
echo "=== Output Data in HDFS ==="
hdfs dfs -cat "$OUTPUT_HDFS/part*"
