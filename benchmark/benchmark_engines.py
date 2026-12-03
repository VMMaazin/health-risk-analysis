#!/usr/bin/env python3
"""
Big Data Health Analytics: Comparative Benchmarking Suite
Compares Apache Spark, Apache Hive, and Apache Pig on equivalent logical workloads
using the UCI Maternal Health Risk dataset in HDFS.
"""

import os
import sys
import time
import json
import csv
import subprocess
import re
from datetime import datetime

RESULTS_JSON = "/home/maazin/BigDataHealthAnalytics/benchmark/benchmark_results.json"
RESULTS_CSV = "/home/maazin/BigDataHealthAnalytics/benchmark/benchmark_results.csv"
HDFS_RAW_PATH = "hdfs://localhost:9000/health-analytics/raw/maternal_health_risk.csv"
HDFS_PARQUET_PATH = "hdfs://localhost:9000/health-analytics/processed/maternal_health_risk"
PIG_SCRIPT_PATH = "/home/maazin/BigDataHealthAnalytics/pig/health_risk_etl.pig"
PIG_BIN = "/home/maazin/pig-0.17.0/bin/pig"
BEELINE_BIN = "/home/maazin/apache-hive-4.1.0-bin/bin/beeline"
HIVE_JDBC_URL = "jdbc:hive2://localhost:10000/health_analytics"

EXPECTED_COUNTS = {
    "low risk": 406,
    "mid risk": 336,
    "high risk": 272
}
TOTAL_ROWS = 1014


def benchmark_spark():
    print("\n[1/3] Benchmarking Apache Spark 3.5.7...")
    from pyspark.sql import SparkSession
    from pyspark.sql.functions import col, trim, count, avg, round as spark_round, min as spark_min, max as spark_max

    # Spark session cold start timing
    t0 = time.time()
    spark = SparkSession.builder \
        .appName("BenchmarkSparkHealthRisk") \
        .master("local[2]") \
        .config("spark.driver.memory", "1g") \
        .getOrCreate()
    session_init_time = time.time() - t0

    # Cold Run: Read data and aggregate
    t_start = time.time()
    df = spark.read.parquet(HDFS_PARQUET_PATH)
    df = df.withColumn("RiskLevel", trim(col("RiskLevel")))
    cold_agg = df.groupBy("RiskLevel").agg(
        count("*").alias("cnt"),
        spark_round(avg("Age"), 1).alias("avg_age"),
        spark_round(avg("SystolicBP"), 1).alias("avg_sys"),
        spark_round(avg("DiastolicBP"), 1).alias("avg_dia"),
        spark_round(avg("BS"), 2).alias("avg_bs"),
        spark_round(avg("BodyTemp"), 1).alias("avg_temp"),
        spark_round(avg("HeartRate"), 1).alias("avg_hr"),
        spark_min("Age").alias("min_age"),
        spark_max("Age").alias("max_age")
    ).collect()
    cold_duration = time.time() - t_start

    # Verify correctness
    spark_counts = {row["RiskLevel"]: row["cnt"] for row in cold_agg}
    correct = (spark_counts == EXPECTED_COUNTS)

    # Warm Run: Repeat the query on existing session
    t_start = time.time()
    warm_agg = df.groupBy("RiskLevel").agg(
        count("*").alias("cnt"),
        spark_round(avg("Age"), 1).alias("avg_age"),
        spark_round(avg("SystolicBP"), 1).alias("avg_sys"),
        spark_round(avg("DiastolicBP"), 1).alias("avg_dia"),
        spark_round(avg("BS"), 2).alias("avg_bs"),
        spark_round(avg("BodyTemp"), 1).alias("avg_temp"),
        spark_round(avg("HeartRate"), 1).alias("avg_hr"),
        spark_min("Age").alias("min_age"),
        spark_max("Age").alias("max_age")
    ).collect()
    warm_duration = time.time() - t_start

    spark.stop()

    results = {
        "engine": "Apache Spark",
        "version": "3.5.7",
        "execution_mode": "In-Memory DAG (DataFrame/MLlib)",
        "workload": "Parquet Scan + GroupBy + Multi-column Statistical Aggregates",
        "input_dataset": "HDFS Parquet (/health-analytics/processed/maternal_health_risk)",
        "input_rows": TOTAL_ROWS,
        "output_rows": len(cold_agg),
        "output_correctness": correct,
        "cold_start_time_sec": round(cold_duration, 3),
        "warm_run_time_sec": round(warm_duration, 3),
        "session_init_time_sec": round(session_init_time, 3),
        "avg_runtime_sec": round((cold_duration + warm_duration) / 2.0, 3),
        "throughput_rows_per_sec": round(TOTAL_ROWS / warm_duration, 1),
        "counts": spark_counts,
        "status": "SUCCESS"
    }
    print(f"  Spark Cold Run: {cold_duration:.3f}s | Warm Run: {warm_duration:.3f}s | Correct: {correct}")
    return results


def benchmark_hive():
    print("\n[2/3] Benchmarking Apache Hive 4.1.0...")
    query = (
        "SELECT RiskLevel, COUNT(*) as cnt, "
        "round(avg(Age),1) as avg_age, "
        "round(avg(SystolicBP),1) as avg_sys, "
        "round(avg(DiastolicBP),1) as avg_dia, "
        "round(avg(BS),2) as avg_bs, "
        "round(avg(BodyTemp),1) as avg_temp, "
        "round(avg(HeartRate),1) as avg_hr "
        "FROM maternal_health_risk_parquet GROUP BY RiskLevel;"
    )

    def run_hive_query():
        cmd = [
            BEELINE_BIN,
            "-u", HIVE_JDBC_URL,
            "-n", "maazin",
            "--outputformat=csv2",
            "-e", query
        ]
        t0 = time.time()
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=120)
        duration = time.time() - t0
        return duration, res.stdout, res.stderr, res.returncode

    # Cold Run
    cold_dur, stdout1, stderr1, code1 = run_hive_query()
    
    # Parse counts from output
    hive_counts = {}
    for line in stdout1.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 2 and parts[0] in EXPECTED_COUNTS:
            try:
                hive_counts[parts[0]] = int(parts[1])
            except ValueError:
                pass

    correct1 = (hive_counts == EXPECTED_COUNTS)

    # Warm Run
    warm_dur, stdout2, stderr2, code2 = run_hive_query()
    warm_counts = {}
    for line in stdout2.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 2 and parts[0] in EXPECTED_COUNTS:
            try:
                warm_counts[parts[0]] = int(parts[1])
            except ValueError:
                pass

    correct2 = (warm_counts == EXPECTED_COUNTS)
    all_correct = correct1 and correct2

    results = {
        "engine": "Apache Hive",
        "version": "4.1.0",
        "execution_mode": "HiveServer2 (MapReduce Local / Embedded Derby Metastore)",
        "workload": "SQL Query (GROUP BY + COUNT + Multi-column AVG)",
        "input_dataset": "HDFS Parquet Table (maternal_health_risk_parquet)",
        "input_rows": TOTAL_ROWS,
        "output_rows": len(hive_counts),
        "output_correctness": all_correct,
        "cold_start_time_sec": round(cold_dur, 3),
        "warm_run_time_sec": round(warm_dur, 3),
        "avg_runtime_sec": round((cold_dur + warm_dur) / 2.0, 3),
        "throughput_rows_per_sec": round(TOTAL_ROWS / warm_dur, 1),
        "counts": hive_counts,
        "status": "SUCCESS" if (code1 == 0 and code2 == 0) else "FAILED"
    }
    print(f"  Hive Cold Run: {cold_dur:.3f}s | Warm Run: {warm_dur:.3f}s | Correct: {all_correct}")
    return results


def benchmark_pig():
    print("\n[3/3] Benchmarking Apache Pig 0.17.0...")
    out_dir_cold = "/health-analytics/pig_output/benchmark_cold"
    out_dir_warm = "/health-analytics/pig_output/benchmark_warm"

    def run_pig_job(target_hdfs_path):
        subprocess.run(["hdfs", "dfs", "-rm", "-r", "-f", target_hdfs_path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        cmd = [
            PIG_BIN,
            "-x", "local",
            "-f", PIG_SCRIPT_PATH,
            "-param", f"OUTPUT_PATH=hdfs://localhost:9000{target_hdfs_path}"
        ]
        t0 = time.time()
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=120)
        duration = time.time() - t0

        cat_res = subprocess.run(["hdfs", "dfs", "-cat", f"{target_hdfs_path}/part*"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        return duration, cat_res.stdout, res.returncode

    # Cold Run
    cold_dur, cat1, code1 = run_pig_job(out_dir_cold)
    pig_counts1 = {}
    for line in cat1.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 2 and parts[0] in EXPECTED_COUNTS:
            try:
                pig_counts1[parts[0]] = int(parts[1])
            except ValueError:
                pass

    correct1 = (pig_counts1 == EXPECTED_COUNTS)

    # Warm Run
    warm_dur, cat2, code2 = run_pig_job(out_dir_warm)
    pig_counts2 = {}
    for line in cat2.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 2 and parts[0] in EXPECTED_COUNTS:
            try:
                pig_counts2[parts[0]] = int(parts[1])
            except ValueError:
                pass

    correct2 = (pig_counts2 == EXPECTED_COUNTS)
    all_correct = correct1 and correct2

    results = {
        "engine": "Apache Pig",
        "version": "0.17.0",
        "execution_mode": "Pig Latin on Hadoop MapReduce (Local Mode)",
        "workload": "CSV ETL (Header Filter + Type Cast + Range Filter + GroupBy + Aggregates)",
        "input_dataset": "HDFS Raw CSV (/health-analytics/raw/maternal_health_risk.csv)",
        "input_rows": TOTAL_ROWS,
        "output_rows": len(pig_counts2),
        "output_correctness": all_correct,
        "cold_start_time_sec": round(cold_dur, 3),
        "warm_run_time_sec": round(warm_dur, 3),
        "avg_runtime_sec": round((cold_dur + warm_dur) / 2.0, 3),
        "throughput_rows_per_sec": round(TOTAL_ROWS / warm_dur, 1),
        "counts": pig_counts2,
        "status": "SUCCESS" if (code1 == 0 and code2 == 0) else "FAILED"
    }
    print(f"  Pig Cold Run: {cold_dur:.3f}s | Warm Run: {warm_dur:.3f}s | Correct: {all_correct}")
    return results


def run_benchmark():
    print("=================================================================")
    print("Starting Big Data Comparative Benchmark: Spark vs Hive vs Pig")
    print(f"Timestamp: {datetime.now().isoformat()}")
    print("Dataset: UCI Maternal Health Risk (1,014 records)")
    print("=================================================================")

    spark_res = benchmark_spark()
    hive_res = benchmark_hive()
    pig_res = benchmark_pig()

    benchmark_data = {
        "benchmark_metadata": {
            "title": "Big Data Health Analytics Comparative Benchmark",
            "timestamp": datetime.now().isoformat(),
            "hardware": {
                "cpu_cores": 4,
                "ram_total": "11 GB",
                "os": "Ubuntu 24.04 LTS (x86_64, Linux Kernel 7.0)"
            },
            "versions": {
                "hadoop": "3.4.3",
                "spark": "3.5.7",
                "hive": "4.1.0",
                "pig": "0.17.0",
                "java_hadoop_spark": "OpenJDK 11.0.32.1",
                "java_hive": "Adoptium JDK 17.0.20.1"
            },
            "dataset_info": {
                "name": "UCI Maternal Health Risk Dataset",
                "total_rows": TOTAL_ROWS,
                "classes": {"low risk": 406, "mid risk": 336, "high risk": 272}
            }
        },
        "engines": [spark_res, hive_res, pig_res]
    }

    # Persist JSON
    os.makedirs(os.path.dirname(RESULTS_JSON), exist_ok=True)
    with open(RESULTS_JSON, "w") as f:
        json.dump(benchmark_data, f, indent=2)
    print(f"\nSaved benchmark results to JSON: {RESULTS_JSON}")

    # Persist CSV
    with open(RESULTS_CSV, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow([
            "Engine", "Version", "ExecutionMode", "Workload", 
            "InputRows", "OutputRows", "ColdStartTimeSec", 
            "WarmRunTimeSec", "AvgRuntimeSec", "ThroughputRowsSec", 
            "Correctness", "Status"
        ])
        for eng in [spark_res, hive_res, pig_res]:
            writer.writerow([
                eng["engine"],
                eng["version"],
                eng["execution_mode"],
                eng["workload"],
                eng["input_rows"],
                eng["output_rows"],
                eng["cold_start_time_sec"],
                eng["warm_run_time_sec"],
                eng["avg_runtime_sec"],
                eng["throughput_rows_per_sec"],
                "PASS" if eng["output_correctness"] else "FAIL",
                eng["status"]
            ])
    print(f"Saved benchmark results to CSV: {RESULTS_CSV}")

    # Print summary table
    print("\n=========================================================================================")
    print(f"{'Engine':<14} | {'Version':<8} | {'Cold Run (s)':<12} | {'Warm Run (s)':<12} | {'Avg Run (s)':<11} | {'Status':<7}")
    print("-----------------------------------------------------------------------------------------")
    for eng in [spark_res, hive_res, pig_res]:
        print(f"{eng['engine']:<14} | {eng['version']:<8} | {eng['cold_start_time_sec']:<12.3f} | {eng['warm_run_time_sec']:<12.3f} | {eng['avg_runtime_sec']:<11.3f} | {eng['status']:<7}")
    print("=========================================================================================")


if __name__ == "__main__":
    run_benchmark()
