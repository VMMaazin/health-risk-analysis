-- Health Analytics Hive Queries
USE health_analytics;

-- Query 1: Record counts by risk category
SELECT 
    RiskLevel, 
    COUNT(*) AS total_count,
    ROUND(COUNT(*) * 100.0 / 1014.0, 2) AS percentage
FROM maternal_health_risk_parquet 
GROUP BY RiskLevel;

-- Query 2: Average patient measurements by risk category
SELECT 
    RiskLevel, 
    COUNT(*) AS count,
    ROUND(AVG(Age), 2) AS avg_age, 
    ROUND(AVG(SystolicBP), 2) AS avg_systolic_bp, 
    ROUND(AVG(DiastolicBP), 2) AS avg_diastolic_bp, 
    ROUND(AVG(BS), 2) AS avg_blood_sugar, 
    ROUND(AVG(BodyTemp), 2) AS avg_body_temp,
    ROUND(AVG(HeartRate), 2) AS avg_heart_rate 
FROM maternal_health_risk_parquet 
GROUP BY RiskLevel;

-- Query 3: Age-group risk summaries
SELECT 
    CASE 
        WHEN Age < 20 THEN 'Under 20'
        WHEN Age BETWEEN 20 AND 35 THEN '20-35'
        ELSE 'Above 35'
    END AS age_group,
    RiskLevel,
    COUNT(*) AS count
FROM maternal_health_risk_parquet
GROUP BY 
    CASE 
        WHEN Age < 20 THEN 'Under 20'
        WHEN Age BETWEEN 20 AND 35 THEN '20-35'
        ELSE 'Above 35'
    END,
    RiskLevel
ORDER BY age_group, RiskLevel;

-- Query 4: Basic descriptive statistics across numeric features
SELECT 
    'Age' AS feature, MIN(Age) AS min_val, MAX(Age) AS max_val, ROUND(AVG(Age), 2) AS avg_val, ROUND(STDDEV(Age), 2) AS std_val FROM maternal_health_risk_parquet
UNION ALL
SELECT 
    'SystolicBP' AS feature, MIN(SystolicBP) AS min_val, MAX(SystolicBP) AS max_val, ROUND(AVG(SystolicBP), 2) AS avg_val, ROUND(STDDEV(SystolicBP), 2) AS std_val FROM maternal_health_risk_parquet
UNION ALL
SELECT 
    'DiastolicBP' AS feature, MIN(DiastolicBP) AS min_val, MAX(DiastolicBP) AS max_val, ROUND(AVG(DiastolicBP), 2) AS avg_val, ROUND(STDDEV(DiastolicBP), 2) AS std_val FROM maternal_health_risk_parquet
UNION ALL
SELECT 
    'BS' AS feature, MIN(BS) AS min_val, MAX(BS) AS max_val, ROUND(AVG(BS), 2) AS avg_val, ROUND(STDDEV(BS), 2) AS std_val FROM maternal_health_risk_parquet
UNION ALL
SELECT 
    'BodyTemp' AS feature, MIN(BodyTemp) AS min_val, MAX(BodyTemp) AS max_val, ROUND(AVG(BodyTemp), 2) AS avg_val, ROUND(STDDEV(BodyTemp), 2) AS std_val FROM maternal_health_risk_parquet
UNION ALL
SELECT 
    'HeartRate' AS feature, MIN(HeartRate) AS min_val, MAX(HeartRate) AS max_val, ROUND(AVG(HeartRate), 2) AS avg_val, ROUND(STDDEV(HeartRate), 2) AS std_val FROM maternal_health_risk_parquet;
