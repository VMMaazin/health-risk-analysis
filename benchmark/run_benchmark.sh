#!/bin/bash
# Runner script for Big Data comparative benchmark suite

set -e

PROJECT_DIR="/home/maazin/BigDataHealthAnalytics"
PYTHON_BIN="$PROJECT_DIR/.venv/bin/python"
SCRIPT="$PROJECT_DIR/benchmark/benchmark_engines.py"

echo "Running Big Data Comparative Benchmark Suite..."
"$PYTHON_BIN" "$SCRIPT"
