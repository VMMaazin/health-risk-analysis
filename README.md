# HealthPulse: Big Data Health Analytics and Machine Learning Platform

**Comparative Benchmarking of Apache Spark, Apache Hive, and Apache Pig on HDFS**

> **Academic & Educational Disclaimer**  
> HealthPulse is an educational engineering demonstration built for academic portfolio presentation and Big Data benchmarking. Model predictions, probability scores, and statistical summaries are strictly for educational evaluation and do **not** constitute clinical diagnostic products or medical advice.

---

## Table of Contents

- [1. Overview](#1-overview)
- [2. Problem Statement & Motivation](#2-problem-statement--motivation)
- [3. Project Objectives](#3-project-objectives)
- [4. Technologies & Tools](#4-technologies--tools)
- [5. System Architecture](#5-system-architecture)
- [6. Big Data Engines & Responsibilities](#6-big-data-engines--responsibilities)
- [7. Dataset Description](#7-dataset-description)
- [8. Data Preprocessing Workflow](#8-data-preprocessing-workflow)
- [9. Random Forest ML Pipeline & Evaluation](#9-random-forest-ml-pipeline--evaluation)
- [10. Flask Backend & API Endpoints](#10-flask-backend--api-endpoints)
- [11. Frontend Architecture](#11-frontend-architecture)
- [12. Comparative Benchmarking Methodology & Results](#12-comparative-benchmarking-methodology--results)
- [13. Prerequisites & Environment Setup](#13-prerequisites--environment-setup)
- [14. Running the Platform](#14-running-the-platform)
- [15. Project Directory Structure](#15-project-directory-structure)
- [16. Limitations & Future Improvements](#16-limitations--future-improvements)

---

## 1. Overview

**HealthPulse** is an end-to-end Big Data analytics and machine learning platform developed inside a single-node **Ubuntu 24.04 LTS VirtualBox VM** (4 CPU cores, 11 GB RAM). It integrates **Apache Hadoop (HDFS & YARN)**, **Apache Spark (PySpark & MLlib)**, **Apache Hive (HiveServer2)**, and **Apache Pig** with a **Flask REST API** and a responsive **HTML5 / CSS3 / Vanilla JavaScript (ES6) / Chart.js** web dashboard.

The platform ingests the UCI Maternal Health Risk dataset into HDFS, transforms it into columnar Parquet format, trains a distributed Random Forest classifier with Spark MLlib, serves real-time predictions and live multi-engine cohort benchmarks, and provides reproducible comparative benchmarks across Spark, Hive, and Pig.

---

## 2. Problem Statement & Motivation

Modern healthcare analytics pipelines must handle both **interactive machine learning inference** and **large-scale batch/SQL/ETL workloads**. Choosing the right Big Data processing engine requires understanding the trade-offs between in-memory DAG execution (Spark), SQL-on-Hadoop warehousing (Hive), and procedural data-flow scripting (Pig).

HealthPulse addresses this by:
1. Building a unified HDFS-backed health risk analytics pipeline using all three engines on the same dataset.
2. Measuring cold-start vs. warm-run latency, throughput, and output consistency across engines under identical hardware constraints.
3. Exposing both ML inference and live multi-engine benchmarking through an accessible web interface.

---

## 3. Project Objectives

- Store raw and processed maternal health datasets in **Apache Hadoop HDFS**.
- Preprocess and validate CSV records into **Apache Parquet** using PySpark.
- Train and persist a **Spark MLlib Random Forest** classification pipeline in HDFS.
- Implement **HiveQL** external tables and analytical queries via **HiveServer2** (resolving Java 17 vs. Java 11 isolation).
- Implement **Apache Pig** Latin ETL scripts for raw CSV cleansing and aggregation.
- Benchmark **Spark vs. Hive vs. Pig** on equivalent multi-column group-by workloads and verify 100% output agreement.
- Serve predictions, dataset analytics, and live engine races via a **Flask** REST API and **Vanilla JS + Chart.js** dashboard.

---

## 4. Technologies & Tools

| Layer | Component | Version | Role |
|---|---|---|---|
| **Storage** | Apache Hadoop HDFS | 3.4.3 | Distributed file system (`hdfs://localhost:9000`) |
| **Resource Mgr** | Apache Hadoop YARN | 3.4.3 | Resource management & NodeManager |
| **ML & Compute** | Apache Spark (PySpark + MLlib) | 3.5.7 | In-memory DAG processing, Parquet ETL, Random Forest |
| **SQL Warehouse** | Apache Hive (HiveServer2 + Derby) | 4.1.0 | ANSI SQL queries on HDFS Parquet (`jdbc:hive2://localhost:10000`) |
| **Procedural ETL** | Apache Pig | 0.17.0 | Pig Latin data-flow ETL on MapReduce local mode |
| **Java Runtimes** | OpenJDK 11 / Adoptium JDK 17 | 11.0.32.1 / 17.0.20.1 | Java 11 for Hadoop/Spark/Pig; isolated Java 17 for Hive 4.1.0 |
| **Backend** | Python & Flask | 3.12.3 / 3.1.3 | REST API, Spark session host, live multi-engine evaluator |
| **Frontend** | HTML5, CSS3, Vanilla JS (ES6), Chart.js | Native / bundled `chart.min.js` | Interactive SPA dashboard (no React, no external JS CDN) |

---

## 5. System Architecture

> **Environment Note:** This project runs on a **single-node Ubuntu 24.04 LTS VirtualBox VM** (4 CPU cores, 11 GB RAM), **not** a multi-node production cluster.

```text
                    [ UCI Maternal Health Risk Dataset (1,014 records) ]
                                             │
                                             ▼
                        [ Apache Hadoop 3.4.3 HDFS (Port 9000) ]
                        ├── /health-analytics/raw/maternal_health_risk.csv
                        ├── /health-analytics/processed/maternal_health_risk (Parquet)
                        ├── /health-analytics/models/health_risk_random_forest
                        └── /health-analytics/pig_output/risk_aggregates
                                             │
            ┌────────────────────────────────┼────────────────────────────────┐
            ▼                                ▼                                ▼
  [ Apache Spark 3.5.7 ]           [ Apache Hive 4.1.0 ]            [ Apache Pig 0.17.0 ]
  ├── PySpark DataFrame Scan       ├── HiveServer2 (Port 10000)     ├── Pig Latin Script (ETL)
  ├── MLlib Random Forest (50)     ├── Embedded Derby Metastore     ├── Header & Range Filter
  └── Real-time Classification     └── SQL Analytics & Aggregates   └── HDFS Clean Output
            │                                │                                │
            └────────────────────────────────┼────────────────────────────────┘
                                             │
                                             ▼
                              [ Flask REST API (Port 5000) ]
                              ├── GET  /health
                              ├── POST /predict
                              ├── POST /evaluate-live
                              ├── GET  /analytics
                              ├── GET  /benchmarks
                              └── GET  /system-info
                                             │
                                             ▼
                 [ HealthPulse Web UI (HTML5 / CSS3 / Vanilla JS / Chart.js) ]
                 ├── Tab 1: Risk Predictor (ML inference + live engine race)
                 ├── Tab 2: Engine Race (Spark vs. Hive vs. Pig benchmarks)
                 └── Tab 3: Dataset Snapshot (Risk, age-group & feature stats)
```

---

## 6. Big Data Engines & Responsibilities

| Engine | Responsibility in HealthPulse |
|---|---|
| **Apache Spark 3.5.7** | Ingests raw CSV from HDFS, cleanses and writes Parquet (`spark/preprocess_health_data.py`), trains and saves the MLlib Random Forest pipeline (`spark/train_health_model.py`), and powers real-time `/predict` and `/evaluate-live` queries inside the Flask backend. |
| **Apache Hive 4.1.0** | Exposes external SQL tables (`maternal_health_risk_parquet` and `maternal_health_risk_raw`) in the `health_analytics` database via HiveServer2 on port `10000` with an embedded Derby metastore, running ANSI SQL aggregations (`hive/analytics_queries.sql`) and live cohort SQL queries. |
| **Apache Pig 0.17.0** | Executes procedural Pig Latin ETL (`pig/health_risk_etl.pig`) directly over raw HDFS CSV data: strips headers, casts types, filters invalid physiological ranges, groups by `RiskLevel`, computes summary statistics, and writes results back to HDFS. |

### Key Engineering Solutions
- **Hive 4.1.0 / Java 17 Isolation:** Hive 4.1.0 requires Java 17 (class version 61.0), whereas Hadoop 3.4.3 and Spark 3.5.7 run on OpenJDK 11. `hive/start_hiveserver2.sh` sets `HADOOP_ENV_PROCESSED=true` and `JAVA_HOME=/opt/java/jdk-17.0.20.1+1` so Hadoop's `hadoop-env.sh` does not override Java back to 11. `hive.exec.mode.local.auto=true` prevents YARN container memory starvation on the single-node VM.
- **Apache Pig 0.17.0 Setup:** Configured to run in MapReduce local mode (`-x local`) against HDFS paths, enabling fast ETL execution without YARN container overhead.

---

## 7. Dataset Description

- **Source:** UCI Maternal Health Risk Dataset (`data/raw/maternal_health_risk.csv`)
- **Total Records:** 1,014 patient records (1,015 lines including CSV header)
- **Input Features (6 numerical):**
  - `Age` (years, range 10–70, mean 29.87)
  - `SystolicBP` (mmHg, range 70–160, mean 113.20)
  - `DiastolicBP` (mmHg, range 49–100, mean 76.46)
  - `BS` — Blood Sugar (mmol/L, range 6.0–19.0, mean 8.73)
  - `BodyTemp` (°F, range 98.0–103.0, mean 98.67)
  - `HeartRate` (bpm, range 7–90, mean 74.30)
- **Target Classes (`RiskLevel`):**
  - `low risk`: 406 records (40.04%)
  - `mid risk`: 336 records (33.14%)
  - `high risk`: 272 records (26.82%)

---

## 8. Data Preprocessing Workflow

Implemented in `spark/preprocess_health_data.py`:
1. Reads `hdfs://localhost:9000/health-analytics/raw/maternal_health_risk.csv` with header and schema inference.
2. Trims leading/trailing whitespace on `RiskLevel`.
3. Drops rows with missing values in any of the 7 columns.
4. Filters for positive physiological measurements (`Age`, `SystolicBP`, `DiastolicBP`, `BS`, `BodyTemp`, `HeartRate > 0`) and valid `RiskLevel` labels (`low risk`, `mid risk`, `high risk`).
5. Writes the validated dataset as **Parquet** to `hdfs://localhost:9000/health-analytics/processed/maternal_health_risk`.

---

## 9. Random Forest ML Pipeline & Evaluation

Implemented in `spark/train_health_model.py`:
- **Pipeline Stages:**
  1. `VectorAssembler` combining `[Age, SystolicBP, DiastolicBP, BS, BodyTemp, HeartRate]` into `features`.
  2. `StringIndexer` on `RiskLevel` with `stringOrderType="alphabetAsc"` (`high risk`, `low risk`, `mid risk`).
  3. `RandomForestClassifier` (`numTrees=50`, `seed=42`).
- **Train / Test Split:** 80% / 20% (`randomSplit([0.8, 0.2], seed=42)` → **846 training rows**, **168 testing rows**).
- **Saved Model Path (HDFS):** `hdfs://localhost:9000/health-analytics/models/health_risk_random_forest`
- **Observed Evaluation Metrics (from `spark/training_log.txt`):**
  - **Test Accuracy:** `0.6786` (**67.86%**)
  - **Weighted F1 Score:** `0.6432`

> **Note on HDFS Artifacts:** The processed Parquet files and trained Spark MLlib model reside in HDFS (`hdfs://localhost:9000/...`) and are not committed to Git. To regenerate them on a fresh HDFS setup, upload `data/raw/maternal_health_risk.csv` to HDFS and run `spark/preprocess_health_data.py` followed by `spark/train_health_model.py`.

---

## 10. Flask Backend & API Endpoints

Implemented in `backend/app.py` and `backend/live_evaluator.py` (default port `5000`):

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Serves the frontend `index.html` SPA. |
| `GET` | `/health` | Returns backend status, `model_loaded` flag, service statuses, and class labels. |
| `POST` | `/predict` | Validates the 6 numeric patient features and runs Spark MLlib Random Forest inference, returning `predicted_category`, class `probabilities`, `execution_time_ms`, and an educational disclaimer. |
| `POST` | `/evaluate-live` | Concurrently executes Spark MLlib + Parquet cohort query, HiveServer2 Beeline SQL query, and Pig Latin MapReduce ETL for the patient's age cohort (`Age ± 5`, clamped to 10–70), returning per-engine timings, speedup ratios, and output-match verification. |
| `GET` | `/analytics` | Returns dataset summary statistics, risk distribution, averages by risk, age-group breakdowns, and feature min/max/mean/std. |
| `GET` | `/benchmarks` | Returns persisted benchmark results from `benchmark/benchmark_results.json`. |
| `GET` | `/system-info` | Returns VM hardware/OS info, Big Data component versions, model metrics, and HDFS paths. |

---

## 11. Frontend Architecture

Built with **HTML5**, **CSS3**, **Vanilla JavaScript (ES6)**, and **Chart.js** (`frontend/js/chart.min.js`) — no React or external JS frameworks:
- **Risk Predictor Tab:** Patient measurement form with input validation, quick presets (*Healthy*, *Borderline*, *High Risk*), real-time Spark MLlib prediction & probability bars, and an optional live multi-engine race chart.
- **Engine Race Tab:** Visualizes persisted Spark vs. Hive vs. Pig benchmark results from `/benchmarks` using Chart.js.
- **Dataset Snapshot Tab:** Displays UCI Maternal Health Risk distributions, age-group risk breakdowns, and feature statistics from `/analytics`.
- **Settings Modal:** Allows configuring a custom API base URL in `localStorage`.

---

## 12. Comparative Benchmarking Methodology & Results

Implemented in `benchmark/benchmark_engines.py`. Each engine executes an equivalent multi-column statistical `GROUP BY RiskLevel` aggregation across all **1,014** records in HDFS:
- **Apache Spark 3.5.7:** PySpark DataFrame scan on HDFS Parquet (`master("local[2]")`, `spark.driver.memory=1g`), measuring cold run (first query after session init) and warm run (second query on active session).
- **Apache Hive 4.1.0:** Beeline JDBC query to HiveServer2 over `maternal_health_risk_parquet` (MapReduce local mode + Derby metastore).
- **Apache Pig 0.17.0:** Pig Latin script (`pig/health_risk_etl.pig`) in local MapReduce mode reading raw CSV from HDFS and writing aggregates back to HDFS.

### Recorded Benchmark Results (`benchmark/benchmark_results.json`)

| Engine | Version | Execution Mode | Cold Start (s) | Warm Run (s) | Avg Runtime (s) | Throughput (rows/s) | Output Verification |
|---|---|---|---|---|---|---|---|
| **Apache Spark** | 3.5.7 | In-Memory DAG (DataFrame/MLlib) | 9.563 | **0.838** | **5.200** | 1,210.1 | PASS (406 low, 336 mid, 272 high) |
| **Apache Hive** | 4.1.0 | HiveServer2 (MapReduce Local / Derby) | 8.519 | **7.244** | **7.881** | 140.0 | PASS (406 low, 336 mid, 272 high) |
| **Apache Pig** | 0.17.0 | Pig Latin on MapReduce (Local) | 6.610 | **7.931** | **7.270** | 127.9 | PASS (406 low, 336 mid, 272 high) |

- **Spark Session Init Time:** `6.664s`
- **Key Takeaway:** Spark's warm run (`0.838s`) is **~8.6× faster than Hive** and **~9.5× faster than Pig** due to in-memory DAG execution and Catalyst optimization, while all three engines produced 100% identical class counts.

---

## 13. Prerequisites & Environment Setup

### System-Level Dependencies (Ubuntu 24.04 LTS VM)
- **Java:** OpenJDK 11 (`11.0.32.1`) for Hadoop/Spark/Pig; Adoptium JDK 17 (`17.0.20.1` at `/opt/java/jdk-17.0.20.1+1`) for HiveServer2
- **Apache Hadoop:** 3.4.3 (`/usr/local/hadoop`, HDFS on `localhost:9000`, YARN)
- **Apache Spark:** 3.5.7 (`/home/maazin/spark-3.5.7-bin-hadoop3` or `SPARK_HOME`)
- **Apache Hive:** 4.1.0 (`/home/maazin/apache-hive-4.1.0-bin`, HiveServer2 on port `10000`)
- **Apache Pig:** 0.17.0 (`/home/maazin/pig-0.17.0/bin/pig`)
- **Python:** 3.12+ with virtual environment (`.venv`)

### Python Dependencies
Install into a virtual environment using `requirements.txt`:
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Adapting VM-Specific Paths
Several scripts reference the original Ubuntu VM paths (`/home/maazin/...`, `/opt/java/jdk-17.0.20.1+1`, `/usr/local/hadoop`, and Beeline user `-n maazin`):
- `backend/app.py` (`SPARK_HOME` env var fallback)
- `backend/live_evaluator.py` (`BEELINE_BIN`, `PIG_BIN`, `-n maazin`)
- `benchmark/benchmark_engines.py` & `benchmark/run_benchmark.sh`
- `hive/start_hiveserver2.sh`, `hive/stop_hiveserver2.sh`, `hive/run_hive_analytics.sh`
- `pig/run_pig_etl.sh`

Update those paths/usernames or set `SPARK_HOME` / `HIVE_HOME` accordingly if deploying on a different machine.

---

## 14. Running the Platform

### Start the Full Platform
```bash
./start_platform.sh
```
Verifies HDFS model presence, starts HiveServer2 (if not running on port `10000`), and launches the Flask backend on `http://localhost:5000`.

### Stop the Platform
```bash
./stop_platform.sh
```

### Individual Workflows & Tests
```bash
# Run backend unit & integration tests (8 test cases)
.venv/bin/python backend/test_app.py

# Run Spark preprocessing and model training (if regenerating HDFS artifacts)
spark-submit spark/preprocess_health_data.py
spark-submit spark/train_health_model.py

# Run Hive analytics queries
./hive/run_hive_analytics.sh

# Run Pig ETL workflow
./pig/run_pig_etl.sh

# Run comparative benchmark suite
./benchmark/run_benchmark.sh
```

---

## 15. Project Directory Structure

```text
BigDataHealthAnalytics/
├── backend/
│   ├── app.py                     # Flask REST API & Spark MLlib serving
│   ├── live_evaluator.py          # Concurrent Spark / Hive / Pig live evaluator
│   └── test_app.py                # Unit & integration test suite (8 tests)
├── benchmark/
│   ├── benchmark_engines.py       # Comparative Spark vs. Hive vs. Pig suite
│   ├── run_benchmark.sh           # Benchmark runner script
│   ├── benchmark_results.json     # Persisted benchmark metrics (JSON)
│   └── benchmark_results.csv      # Persisted benchmark metrics (CSV)
├── data/
│   └── raw/
│       └── maternal_health_risk.csv   # UCI Maternal Health Risk dataset (1,014 rows)
├── frontend/
│   ├── index.html                 # Dashboard SPA
│   ├── css/style.css              # Responsive glassmorphism styles
│   └── js/
│       ├── app.js                 # Vanilla ES6 client & Chart.js rendering
│       └── chart.min.js           # Bundled Chart.js library
├── hive/
│   ├── create_tables.sql          # External Hive table DDL (Parquet & CSV)
│   ├── analytics_queries.sql      # Analytical HiveQL queries
│   ├── run_hive_analytics.sh      # Beeline query runner
│   ├── start_hiveserver2.sh       # Isolated Java 17 HiveServer2 launcher
│   └── stop_hiveserver2.sh        # HiveServer2 shutdown script
├── pig/
│   ├── health_risk_etl.pig        # Pig Latin ETL & aggregation script
│   └── run_pig_etl.sh             # Pig runner with HDFS output persistence
├── spark/
│   ├── inspect_dataset.py         # Raw CSV schema & null inspection
│   ├── preprocess_health_data.py  # CSV cleansing & HDFS Parquet export
│   ├── verify_processed_data.py   # Parquet validation script
│   ├── train_health_model.py      # MLlib Random Forest training pipeline
│   ├── predict_health_risk.py     # Standalone Spark prediction demo
│   └── test_dataframe.py          # PySpark DataFrame sanity check
├── .gitignore                     # Excludes .venv, logs, PIDs, caches, runtime files
├── requirements.txt               # Python package dependencies
├── start_platform.sh              # Single-command platform launcher
├── stop_platform.sh               # Single-command platform shutdown
└── README.md                      # Project documentation
```

---

## 16. Limitations & Future Improvements

- **Single-Node VM Constraints:** Running HDFS, YARN, Spark, HiveServer2, and Flask on a single 4-core / 11 GB RAM VM limits horizontal scalability and requires local execution modes for Hive/Pig.
- **Dataset Size:** The UCI Maternal Health Risk dataset contains 1,014 records, which demonstrates functional equivalence and engine startup/execution overhead rather than multi-gigabyte distributed I/O scaling.
- **Model Accuracy (67.86%):** A baseline 50-tree Random Forest without hyperparameter tuning or class balancing leaves room for improvement (e.g., cross-validation, feature engineering, or gradient-boosted trees).
- **Configuration Portability:** Hardcoded `/home/maazin/...` paths in shell/Python scripts can be externalized to a `.env` or config file in future iterations.
