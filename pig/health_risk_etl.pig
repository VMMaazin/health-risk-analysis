-- Apache Pig ETL Workflow: Maternal Health Risk Data Processing
-- Reads raw CSV from HDFS, filters header and invalid rows, casts types, groups by risk, and computes clinical aggregates

-- Define default output path in HDFS if not provided via command line parameter
%default OUTPUT_PATH 'hdfs://localhost:9000/health-analytics/pig_output/risk_aggregates'
%default INPUT_PATH 'hdfs://localhost:9000/health-analytics/raw/maternal_health_risk.csv'

-- 1. Load raw CSV data
raw_records = LOAD '$INPUT_PATH' USING PigStorage(',') AS (
    raw_age:chararray,
    raw_systolic:chararray,
    raw_diastolic:chararray,
    raw_bs:chararray,
    raw_bodytemp:chararray,
    raw_heartrate:chararray,
    raw_risklevel:chararray
);

-- 2. Filter out header row (handling potential UTF-8 BOM or whitespace)
no_header = FILTER raw_records BY 
    raw_age != 'Age' 
    AND raw_risklevel != 'RiskLevel'
    AND raw_risklevel IS NOT NULL;

-- 3. Cast numeric columns and normalize string fields
cleaned = FOREACH no_header GENERATE 
    (int)TRIM(raw_age) AS Age,
    (int)TRIM(raw_systolic) AS SystolicBP,
    (int)TRIM(raw_diastolic) AS DiastolicBP,
    (double)TRIM(raw_bs) AS BS,
    (double)TRIM(raw_bodytemp) AS BodyTemp,
    (int)TRIM(raw_heartrate) AS HeartRate,
    (chararray)TRIM(raw_risklevel) AS RiskLevel;

-- 4. Filter malformed rows (sanity checks on ranges)
valid_records = FILTER cleaned BY 
    Age IS NOT NULL AND Age > 0 AND Age < 120 AND
    SystolicBP IS NOT NULL AND SystolicBP > 0 AND
    DiastolicBP IS NOT NULL AND DiastolicBP > 0 AND
    BS IS NOT NULL AND BS > 0.0 AND
    BodyTemp IS NOT NULL AND BodyTemp >= 80.0 AND
    HeartRate IS NOT NULL AND HeartRate > 0 AND
    RiskLevel IS NOT NULL;

-- 5. Group by risk category
grouped_by_risk = GROUP valid_records BY RiskLevel;

-- 6. Calculate statistical aggregates per risk category
risk_summary = FOREACH grouped_by_risk GENERATE 
    group AS RiskLevel,
    COUNT(valid_records) AS total_patients,
    ROUND(AVG(valid_records.Age) * 10.0) / 10.0 AS avg_age,
    ROUND(AVG(valid_records.SystolicBP) * 10.0) / 10.0 AS avg_systolic,
    ROUND(AVG(valid_records.DiastolicBP) * 10.0) / 10.0 AS avg_diastolic,
    ROUND(AVG(valid_records.BS) * 100.0) / 100.0 AS avg_bs,
    ROUND(AVG(valid_records.BodyTemp) * 10.0) / 10.0 AS avg_bodytemp,
    ROUND(AVG(valid_records.HeartRate) * 10.0) / 10.0 AS avg_heartrate,
    MIN(valid_records.Age) AS min_age,
    MAX(valid_records.Age) AS max_age;

-- 7. Persist results to HDFS
STORE risk_summary INTO '$OUTPUT_PATH' USING PigStorage(',');
