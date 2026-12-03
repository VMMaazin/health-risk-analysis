from pyspark.sql import SparkSession
from pyspark.sql.functions import col, sum as spark_sum

spark = SparkSession.builder \
    .appName("InspectHealthDataset") \
    .getOrCreate()

path = "hdfs://localhost:9000/health-analytics/raw/maternal_health_risk.csv"

df = spark.read \
    .option("header", True) \
    .option("inferSchema", True) \
    .csv(path)

print("\n=== Dataset Schema ===")
df.printSchema()

print("\n=== First 10 Records ===")
df.show(10, truncate=False)

print("\n=== Dataset Row Count ===")
print(df.count())

print("\n=== Missing Values Per Column ===")
df.select([
    spark_sum(col(c).isNull().cast("int")).alias(c)
    for c in df.columns
]).show()

spark.stop()
