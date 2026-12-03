from pyspark.sql import SparkSession
from pyspark.sql.functions import col, trim

spark = SparkSession.builder \
    .appName("HealthDataPreprocessing") \
    .getOrCreate()

source = (
    "hdfs://localhost:9000/health-analytics/raw/"
    "maternal_health_risk.csv"
)

output = (
    "hdfs://localhost:9000/health-analytics/processed/"
    "maternal_health_risk"
)

df = spark.read.option("header", True) \
    .option("inferSchema", True).csv(source)

# Normalize whitespace in the categorical target.
df = df.withColumn("RiskLevel", trim(col("RiskLevel")))

# Remove rows missing any required value.
required = [
    "Age", "SystolicBP", "DiastolicBP",
    "BS", "BodyTemp", "HeartRate", "RiskLevel"
]
df = df.dropna(subset=required)

# Keep valid, positive measurements and known labels.
df = df.filter(
    (col("Age") > 0) &
    (col("SystolicBP") > 0) &
    (col("DiastolicBP") > 0) &
    (col("BS") > 0) &
    (col("BodyTemp") > 0) &
    (col("HeartRate") > 0) &
    (col("RiskLevel").isin("low risk", "mid risk", "high risk"))
)

print("\n=== Rows after basic validation ===")
print(df.count())

print("\n=== Risk-level distribution ===")
df.groupBy("RiskLevel").count().orderBy("RiskLevel").show()

print("\n=== Duplicate row count ===")
print(df.count() - df.dropDuplicates().count())

# Save as Parquet for efficient downstream analytics.
df.write.mode("overwrite").parquet(output)

print("\n=== Saved cleaned dataset to ===")
print(output)

spark.stop()
