from pyspark.sql import SparkSession
from pyspark.sql.functions import avg, max, min

spark = SparkSession.builder \
    .appName("HealthAnalyticsDataFrameTest") \
    .getOrCreate()

data = [
    (1, 120, 80, 95, 72),
    (2, 145, 95, 160, 90),
    (3, 110, 70, 85, 68),
    (4, 135, 88, 130, 82),
]

columns = [
    "patient_id",
    "systolic_bp",
    "diastolic_bp",
    "blood_sugar",
    "heart_rate"
]

df = spark.createDataFrame(data, columns)

print("\n=== Sample Health Records ===")
df.show()

print("\n=== Summary Statistics ===")
df.select(
    avg("systolic_bp").alias("avg_systolic_bp"),
    avg("blood_sugar").alias("avg_blood_sugar"),
    min("heart_rate").alias("min_heart_rate"),
    max("heart_rate").alias("max_heart_rate")
).show()

spark.stop()
