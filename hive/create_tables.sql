-- Health Analytics Hive DDL
-- Creates the health_analytics database and external tables over HDFS data

CREATE DATABASE IF NOT EXISTS health_analytics;
USE health_analytics;

-- Table over cleaned Parquet dataset in HDFS
CREATE EXTERNAL TABLE IF NOT EXISTS maternal_health_risk_parquet (
    Age INT,
    SystolicBP INT,
    DiastolicBP INT,
    BS DOUBLE,
    BodyTemp DOUBLE,
    HeartRate INT,
    RiskLevel STRING
)
STORED AS PARQUET
LOCATION 'hdfs://localhost:9000/health-analytics/processed/maternal_health_risk';

-- Table over raw CSV dataset in HDFS
CREATE EXTERNAL TABLE IF NOT EXISTS maternal_health_risk_raw (
    Age INT,
    SystolicBP INT,
    DiastolicBP INT,
    BS DOUBLE,
    BodyTemp DOUBLE,
    HeartRate INT,
    RiskLevel STRING
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION 'hdfs://localhost:9000/health-analytics/raw'
TBLPROPERTIES ("skip.header.line.count"="1");
