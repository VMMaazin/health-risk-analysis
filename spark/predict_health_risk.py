
from pyspark.sql import SparkSession
from pyspark.sql.functions import trim, col
from pyspark.ml import PipelineModel

spark = (
    SparkSession.builder
    .appName("HealthRiskPrediction")
    .getOrCreate()
)

model_path = (
    "hdfs://localhost:9000/health-analytics/models/"
    "health_risk_random_forest"
)

# Load the trained pipeline
model = PipelineModel.load(model_path)

# Example patient measurements
patient = [{
    "Age": 25,
    "SystolicBP": 120,
    "DiastolicBP": 80,
    "BS": 7.0,
    "BodyTemp": 98.6,
    "HeartRate": 78
}]

patient_df = spark.createDataFrame(patient)

# Generate prediction
result = model.transform(patient_df)

# Convert the numeric prediction back to its class name
label_indexer = model.stages[1]
labels = label_indexer.labels

predicted_index = int(
    result.select("prediction").first()["prediction"]
)

predicted_label = labels[predicted_index]

print("\n--- Health Risk Prediction Demo ---")
print("Age:", patient[0]["Age"])
print("Systolic BP:", patient[0]["SystolicBP"])
print("Diastolic BP:", patient[0]["DiastolicBP"])
print("Blood Sugar:", patient[0]["BS"])
print("Body Temperature:", patient[0]["BodyTemp"])
print("Heart Rate:", patient[0]["HeartRate"])
print("Predicted category:", predicted_label)

spark.stop()
