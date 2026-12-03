#!/bin/bash
# Executes Hive analytics queries and records execution time

HIVE_HOME="${HIVE_HOME:-/home/maazin/apache-hive-4.1.0-bin}"
SQL_FILE="/home/maazin/BigDataHealthAnalytics/hive/analytics_queries.sql"

echo "=== Executing Hive Analytics Queries ==="
START_TIME=$(date +%s%N)

"$HIVE_HOME/bin/beeline" -u "jdbc:hive2://localhost:10000/health_analytics" -n maazin -f "$SQL_FILE"

END_TIME=$(date +%s%N)
DURATION_MS=$(( (END_TIME - START_TIME) / 1000000 ))
DURATION_SEC=$(echo "scale=3; $DURATION_MS / 1000" | bc 2>/dev/null || awk "BEGIN {print $DURATION_MS/1000}")

echo "=== Hive Analytics Completed ==="
echo "Total Execution Time: ${DURATION_SEC}s (${DURATION_MS} ms)"
