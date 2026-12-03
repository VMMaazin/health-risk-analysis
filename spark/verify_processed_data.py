from pyspark.sql import SparkSession
from pyspark.sql.functions import trim, col

spark = SparkSession.builder \
    .appName("VerifyProcessedHealthData") \
    .getOrCreate()

path = "hdfs://localhost:9000/health-analytics/processed/maternal_health_risk"

df = spark.read.parquet(path)

print("Total cleaned rows:", df.count())

print("Risk-level distribution:")
df.groupBy(trim(col("RiskLevel")).alias("RiskLevel")) \
    .count().orderBy("RiskLevel").show()

print("Sample cleaned records:")
df.show(5, truncate=False)

spark.stop()
