"""
Live Multi-Engine Evaluator for Health Analytics
Executes PySpark MLlib inference, Apache Hive SQL queries, and Apache Pig Latin ETL
concurrently for a specific patient's demographic cohort on HDFS.
Measures real-time execution duration for each engine dynamically.
"""

import os
import sys
import time
import subprocess
import concurrent.futures
import re
import logging
from pyspark.sql.functions import col

logger = logging.getLogger("LiveEvaluator")

BEELINE_BIN = "/home/maazin/apache-hive-4.1.0-bin/bin/beeline"
HIVE_JDBC_URL = "jdbc:hive2://localhost:10000/health_analytics"
PIG_BIN = "/home/maazin/pig-0.17.0/bin/pig"
HDFS_RAW_CSV = "hdfs://localhost:9000/health-analytics/raw/maternal_health_risk.csv"
HDFS_PARQUET_PATH = "hdfs://localhost:9000/health-analytics/processed/maternal_health_risk"


def evaluate_patient_cohort(spark, model, labels, patient_data):
    """
    Executes PySpark MLlib prediction, Hive SQL cohort query, and Pig ETL cohort filter
    in parallel for the input patient data and records precise execution durations.
    """
    age = int(patient_data["Age"])
    min_age = max(10, age - 5)
    max_age = min(70, age + 5)

    # 1. PySpark MLlib & DataFrame
    def run_spark():
        t0 = time.perf_counter()
        # MLlib inference
        patient_df = spark.createDataFrame([patient_data])
        res = model.transform(patient_df).first()
        pred_idx = int(res["prediction"])
        pred_label = labels[pred_idx]
        probs = {labels[i]: round(float(res["probability"].toArray()[i]), 4) for i in range(len(labels))}

        # Cohort query on HDFS parquet
        df = spark.read.parquet(HDFS_PARQUET_PATH)
        cohort = df.filter((col("Age") >= min_age) & (col("Age") <= max_age)).groupBy("RiskLevel").count().collect()
        counts = {row["RiskLevel"].strip(): int(row["count"]) for row in cohort}
        dur = time.perf_counter() - t0

        return {
            "engine": "Apache Spark",
            "version": "3.5.7",
            "task": f"MLlib Inference + Parquet Cohort Aggregation (Age {min_age}-{max_age})",
            "execution_time_sec": round(dur, 3),
            "execution_time_ms": round(dur * 1000, 1),
            "counts": counts,
            "prediction": pred_label,
            "probabilities": probs,
            "status": "SUCCESS"
        }

    # 2. Apache Hive SQL via Beeline
    def run_hive():
        t0 = time.perf_counter()
        query = f"SELECT RiskLevel, count(*) FROM maternal_health_risk_parquet WHERE Age BETWEEN {min_age} AND {max_age} GROUP BY RiskLevel;"
        cmd = [
            BEELINE_BIN,
            "-u", HIVE_JDBC_URL,
            "-n", "maazin",
            "--outputformat=csv2",
            "-e", query
        ]
        try:
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=60)
            dur = time.perf_counter() - t0
            counts = {}
            for line in res.stdout.splitlines():
                parts = [p.strip() for p in line.split(",")]
                if len(parts) >= 2 and parts[0] in ["low risk", "mid risk", "high risk"]:
                    try:
                        counts[parts[0]] = int(parts[1])
                    except ValueError:
                        pass
            return {
                "engine": "Apache Hive",
                "version": "4.1.0",
                "task": f"HiveServer2 SQL MapReduce on HDFS Parquet (Age {min_age}-{max_age})",
                "execution_time_sec": round(dur, 3),
                "execution_time_ms": round(dur * 1000, 1),
                "counts": counts,
                "status": "SUCCESS" if res.returncode == 0 else "FAILED"
            }
        except Exception as e:
            dur = time.perf_counter() - t0
            return {
                "engine": "Apache Hive",
                "version": "4.1.0",
                "task": f"HiveServer2 SQL Query (Age {min_age}-{max_age})",
                "execution_time_sec": round(dur, 3),
                "execution_time_ms": round(dur * 1000, 1),
                "counts": {},
                "status": f"ERROR: {str(e)}"
            }

    # 3. Apache Pig Latin ETL
    def run_pig():
        t0 = time.perf_counter()
        pig_script = (
            f"raw = LOAD '{HDFS_RAW_CSV}' USING PigStorage(',') AS (a:chararray,s:chararray,d:chararray,b:chararray,t:chararray,h:chararray,r:chararray); "
            f"f = FILTER raw BY r != 'RiskLevel' AND (int)a >= {min_age} AND (int)a <= {max_age}; "
            f"g = GROUP f BY r; "
            f"c = FOREACH g GENERATE group, COUNT(f); "
            f"DUMP c;"
        )
        cmd = [PIG_BIN, "-x", "local", "-e", pig_script]
        try:
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=60)
            dur = time.perf_counter() - t0
            counts = {}
            for match in re.findall(r'\(([^,\)]+),(\d+)\)', res.stdout):
                risk = match[0].strip()
                if risk in ["low risk", "mid risk", "high risk"]:
                    counts[risk] = int(match[1])
            return {
                "engine": "Apache Pig",
                "version": "0.17.0",
                "task": f"Pig Latin MapReduce ETL on HDFS CSV (Age {min_age}-{max_age})",
                "execution_time_sec": round(dur, 3),
                "execution_time_ms": round(dur * 1000, 1),
                "counts": counts,
                "status": "SUCCESS" if res.returncode == 0 else "FAILED"
            }
        except Exception as e:
            dur = time.perf_counter() - t0
            return {
                "engine": "Apache Pig",
                "version": "0.17.0",
                "task": f"Pig Latin MapReduce ETL (Age {min_age}-{max_age})",
                "execution_time_sec": round(dur, 3),
                "execution_time_ms": round(dur * 1000, 1),
                "counts": {},
                "status": f"ERROR: {str(e)}"
            }

    # Run concurrently
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        f_spark = executor.submit(run_spark)
        f_hive = executor.submit(run_hive)
        f_pig = executor.submit(run_pig)

        spark_res = f_spark.result()
        hive_res = f_hive.result()
        pig_res = f_pig.result()

    # Calculate comparative ratios
    spark_time = max(spark_res["execution_time_sec"], 0.001)
    speedup_vs_hive = round(hive_res["execution_time_sec"] / spark_time, 1) if hive_res["execution_time_sec"] > 0 else 1.0
    speedup_vs_pig = round(pig_res["execution_time_sec"] / spark_time, 1) if pig_res["execution_time_sec"] > 0 else 1.0

    # Verify if outputs matched across engines
    matched = (spark_res["counts"] == hive_res["counts"] == pig_res["counts"]) if (spark_res["counts"] and hive_res["counts"] and pig_res["counts"]) else False

    return {
        "spark": spark_res,
        "hive": hive_res,
        "pig": pig_res,
        "cohort_range": {"min_age": min_age, "max_age": max_age},
        "speedup_vs_hive": speedup_vs_hive,
        "speedup_vs_pig": speedup_vs_pig,
        "correctness_match": matched
    }
