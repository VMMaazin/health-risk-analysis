from pyspark.sql import SparkSession
from pyspark.sql.functions import trim, col
from pyspark.ml import Pipeline
from pyspark.ml.feature import VectorAssembler, StringIndexer
from pyspark.ml.classification import RandomForestClassifier
from pyspark.ml.evaluation import MulticlassClassificationEvaluator

spark = SparkSession.builder \
    .appName("HealthRiskModelTraining") \
    .getOrCreate()

data_path = (
    "hdfs://localhost:9000/health-analytics/processed/"
    "maternal_health_risk"
)

model_path = (
    "hdfs://localhost:9000/health-analytics/models/"
    "health_risk_random_forest"
)

df = spark.read.parquet(data_path)

# Normalize labels to remove leading/trailing whitespace.
df = df.withColumn("RiskLevel", trim(col("RiskLevel")))

features = [
    "Age",
    "SystolicBP",
    "DiastolicBP",
    "BS",
    "BodyTemp",
    "HeartRate"
]

assembler = VectorAssembler(
    inputCols=features,
    outputCol="features"
)

label_indexer = StringIndexer(
    inputCol="RiskLevel",
    outputCol="label",
    stringOrderType="alphabetAsc"
)

classifier = RandomForestClassifier(
    featuresCol="features",
    labelCol="label",
    numTrees=50,
    seed=42
)

pipeline = Pipeline(stages=[
    assembler,
    label_indexer,
    classifier
])

train_df, test_df = df.randomSplit([0.8, 0.2], seed=42)

print("Training rows:", train_df.count())
print("Testing rows:", test_df.count())

model = pipeline.fit(train_df)
predictions = model.transform(test_df)

evaluator = MulticlassClassificationEvaluator(
    labelCol="label",
    predictionCol="prediction",
    metricName="accuracy"
)

accuracy = evaluator.evaluate(predictions)

f1_evaluator = MulticlassClassificationEvaluator(
    labelCol="label",
    predictionCol="prediction",
    metricName="f1"
)

f1_score = f1_evaluator.evaluate(predictions)

print(f"Test accuracy: {accuracy:.4f}")
print(f"Test F1 score: {f1_score:.4f}")

print("Predictions on test samples:")
predictions.select(
    "RiskLevel", "prediction", "probability"
).show(10, truncate=False)

model.write().overwrite().save(model_path)

print("Saved model to:", model_path)

spark.stop()
