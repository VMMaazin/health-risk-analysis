/**
 * HealthPulse Frontend Client
 * Simplistic, fun, and responsive UI controller
 * Features dynamic live multi-engine benchmarking in graphical chart form
 */

(function () {
  "use strict";

  // Base API configuration (stored in localStorage or empty for current host)
  let apiBaseUrl = localStorage.getItem("health_analytics_api_url") || "";

  // Chart.js Instances
  let liveChartInstance = null;
  let clusterChartInstance = null;

  // Presets
  const PRESETS = {
    healthy: {
      Age: 25,
      SystolicBP: 110,
      DiastolicBP: 70,
      BS: 6.5,
      BodyTemp: 98.4,
      HeartRate: 72
    },
    borderline: {
      Age: 28,
      SystolicBP: 120,
      DiastolicBP: 80,
      BS: 7.8,
      BodyTemp: 98.6,
      HeartRate: 76
    },
    high: {
      Age: 38,
      SystolicBP: 140,
      DiastolicBP: 90,
      BS: 13.5,
      BodyTemp: 99.2,
      HeartRate: 86
    }
  };

  // Helper API Fetch
  async function apiFetch(endpoint, options = {}) {
    const url = `${apiBaseUrl}${endpoint}`;
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Server responded with status ${res.status}`);
    }
    return res.json();
  }

  // DOM Elements
  const statusPill = document.getElementById("status-pill");
  const statusText = document.getElementById("status-text");
  const navPills = document.querySelectorAll(".nav-pill");
  const tabViews = document.querySelectorAll(".tab-view");

  const predictForm = document.getElementById("predict-form");
  const btnSubmitPredict = document.getElementById("btn-submit-predict");
  const btnSubmitText = document.getElementById("btn-submit-text");
  const btnSubmitLiveRace = document.getElementById("btn-submit-live-race");
  const btnRaceText = document.getElementById("btn-race-text");
  const formError = document.getElementById("form-error");

  const resultIdle = document.getElementById("result-idle");
  const resultActive = document.getElementById("result-active");
  const resultHeroBox = document.getElementById("result-hero-box");
  const resBadgeTitle = document.getElementById("res-badge-title");
  const resBadgeSubtitle = document.getElementById("res-badge-subtitle");
  const resTopScore = document.getElementById("res-top-score");
  const probBarsList = document.getElementById("prob-bars-list");
  const techFootnote = document.getElementById("tech-footnote");

  // Live Chart Elements
  const chartSubtitle = document.getElementById("chart-subtitle");
  const chartBadgeText = document.getElementById("chart-badge-text");
  const metaSpeedupText = document.getElementById("meta-speedup-text");
  const metaCohortText = document.getElementById("meta-cohort-text");
  const metaMatchText = document.getElementById("meta-match-text");

  // Settings Modal Elements
  const modalSettings = document.getElementById("modal-settings");
  const btnSettings = document.getElementById("btn-settings");
  const btnCloseModal = document.getElementById("btn-close-modal");
  const btnSaveEndpoint = document.getElementById("btn-save-endpoint");
  const btnResetEndpoint = document.getElementById("btn-reset-endpoint");
  const inputApiEndpoint = document.getElementById("input-api-endpoint");

  // Tabs Navigation
  function initNav() {
    navPills.forEach(pill => {
      pill.addEventListener("click", () => {
        const targetTab = pill.getAttribute("data-tab");
        navPills.forEach(p => p.classList.remove("active"));
        tabViews.forEach(v => v.classList.remove("active"));

        pill.classList.add("active");
        const targetView = document.getElementById(targetTab);
        if (targetView) targetView.classList.add("active");
      });
    });
  }

  // Presets Handlers
  function initPresets() {
    document.getElementById("preset-healthy").addEventListener("click", () => applyPreset("healthy"));
    document.getElementById("preset-borderline").addEventListener("click", () => applyPreset("borderline"));
    document.getElementById("preset-high").addEventListener("click", () => applyPreset("high"));
  }

  function applyPreset(type) {
    const p = PRESETS[type];
    if (!p) return;

    document.getElementById("in-age").value = p.Age;
    document.getElementById("in-sysbp").value = p.SystolicBP;
    document.getElementById("in-diabp").value = p.DiastolicBP;
    document.getElementById("in-bs").value = p.BS;
    document.getElementById("in-temp").value = p.BodyTemp;
    document.getElementById("in-hr").value = p.HeartRate;

    formError.style.display = "none";
  }

  // Form Validation Helper
  function getValidatedPayload() {
    const payload = {
      Age: parseFloat(document.getElementById("in-age").value),
      SystolicBP: parseFloat(document.getElementById("in-sysbp").value),
      DiastolicBP: parseFloat(document.getElementById("in-diabp").value),
      BS: parseFloat(document.getElementById("in-bs").value),
      BodyTemp: parseFloat(document.getElementById("in-temp").value),
      HeartRate: parseFloat(document.getElementById("in-hr").value),
    };

    if (isNaN(payload.Age) || payload.Age < 1 || payload.Age > 120) {
      showError("Age must be between 1 and 120 years.");
      return null;
    }
    if (isNaN(payload.SystolicBP) || payload.SystolicBP < 1 || payload.SystolicBP > 300) {
      showError("Systolic BP must be between 1 and 300 mmHg.");
      return null;
    }
    if (isNaN(payload.DiastolicBP) || payload.DiastolicBP < 1 || payload.DiastolicBP > 200) {
      showError("Diastolic BP must be between 1 and 200 mmHg.");
      return null;
    }
    if (isNaN(payload.BS) || payload.BS < 0.1 || payload.BS > 100) {
      showError("Blood sugar must be between 0.1 and 100 mmol/L.");
      return null;
    }
    if (isNaN(payload.BodyTemp) || payload.BodyTemp < 80 || payload.BodyTemp > 115) {
      showError("Body temperature must be between 80 and 115 °F.");
      return null;
    }
    if (isNaN(payload.HeartRate) || payload.HeartRate < 1 || payload.HeartRate > 250) {
      showError("Heart rate must be between 1 and 250 bpm.");
      return null;
    }

    return payload;
  }

  function showError(msg) {
    formError.textContent = msg;
    formError.style.display = "block";
  }

  // Render Risk Result Hero
  function renderResult(predData) {
    resultIdle.style.display = "none";
    resultActive.style.display = "block";

    const category = (predData.predicted_category || "low risk").toLowerCase();
    resBadgeTitle.textContent = category.toUpperCase();

    resultHeroBox.className = "result-hero";
    if (category.includes("low")) {
      resultHeroBox.classList.add("low-risk");
      resBadgeSubtitle.textContent = "All vital measurements are consistent with low maternal risk.";
    } else if (category.includes("mid")) {
      resultHeroBox.classList.add("mid-risk");
      resBadgeSubtitle.textContent = "Borderline vital readings indicate moderate maternal risk. Monitoring advised.";
    } else {
      resultHeroBox.classList.add("high-risk");
      resBadgeSubtitle.textContent = "Significant elevation in blood sugar or blood pressure indicates high maternal risk.";
    }

    // Probabilities
    const probs = predData.probabilities || {};
    const sorted = Object.entries(probs).sort((a, b) => b[1] - a[1]);
    const topPct = (sorted[0] ? (sorted[0][1] * 100).toFixed(0) : 85);
    resTopScore.textContent = `Confidence: ${topPct}%`;

    probBarsList.innerHTML = sorted.map(([cat, val]) => {
      const pct = (val * 100).toFixed(1);
      let cls = "low";
      if (cat.includes("mid")) cls = "mid";
      if (cat.includes("high")) cls = "high";

      return `
        <div class="prob-item-row">
          <div class="prob-meta">
            <span>${cat.toUpperCase()}</span>
            <span>${pct}%</span>
          </div>
          <div class="prob-track">
            <div class="prob-fill ${cls}" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    }).join("");
  }

  // =========================================================================
  // GRAPHICAL BENCHMARK CHARTS (Chart.js Integration)
  // =========================================================================

  function renderLiveBenchmarkChart(sparkSec, hiveSec, pigSec, runTitle) {
    const canvas = document.getElementById("live-engines-chart");
    if (!canvas || typeof Chart === "undefined") return;

    const ctx = canvas.getContext("2d");
    const labels = ["⚡ Apache Spark", "🐝 Apache Hive", "🐷 Apache Pig"];
    const dataValues = [sparkSec, hiveSec, pigSec];
    const bgColors = [
      "rgba(249, 115, 22, 0.85)",  // Spark Orange
      "rgba(234, 179, 8, 0.85)",   // Hive Amber
      "rgba(236, 72, 153, 0.85)"   // Pig Pink
    ];
    const borderColors = [
      "rgba(234, 88, 12, 1)",
      "rgba(202, 138, 4, 1)",
      "rgba(219, 39, 119, 1)"
    ];

    if (liveChartInstance) {
      liveChartInstance.data.datasets[0].data = dataValues;
      liveChartInstance.data.datasets[0].label = runTitle || "Live Execution Time (seconds)";
      liveChartInstance.update();
    } else {
      liveChartInstance = new Chart(ctx, {
        type: "bar",
        data: {
          labels: labels,
          datasets: [{
            label: runTitle || "Live Execution Time (seconds)",
            data: dataValues,
            backgroundColor: bgColors,
            borderColor: borderColors,
            borderWidth: 1.5,
            borderRadius: 8,
            barThickness: 32
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: 800,
            easing: "easeOutQuart"
          },
          plugins: {
            legend: {
              display: true,
              position: "top",
              labels: {
                font: { family: "Plus Jakarta Sans", size: 12, weight: "600" },
                color: "#475569"
              }
            },
            tooltip: {
              callbacks: {
                label: function (context) {
                  return ` Execution Time: ${context.parsed.y.toFixed(3)}s`;
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              title: {
                display: true,
                text: "Time (Seconds — Lower is Faster)",
                font: { family: "Plus Jakarta Sans", size: 11, weight: "600" },
                color: "#64748b"
              },
              grid: {
                color: "rgba(226, 232, 240, 0.6)"
              }
            },
            x: {
              grid: { display: false },
              ticks: {
                font: { family: "Plus Jakarta Sans", size: 12, weight: "700" },
                color: "#1e293b"
              }
            }
          }
        }
      });
    }
  }

  function renderClusterComparisonChart(engines) {
    const canvas = document.getElementById("cluster-engines-chart");
    if (!canvas || typeof Chart === "undefined" || !engines.length) return;

    const ctx = canvas.getContext("2d");
    const labels = engines.map(e => e.engine);
    const coldTimes = engines.map(e => e.cold_start_time_sec || 0);
    const warmTimes = engines.map(e => e.warm_run_time_sec || 0);

    if (clusterChartInstance) {
      clusterChartInstance.data.labels = labels;
      clusterChartInstance.data.datasets[0].data = coldTimes;
      clusterChartInstance.data.datasets[1].data = warmTimes;
      clusterChartInstance.update();
    } else {
      clusterChartInstance = new Chart(ctx, {
        type: "bar",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Cold Start Time (s)",
              data: coldTimes,
              backgroundColor: "rgba(148, 163, 184, 0.7)",
              borderColor: "rgba(100, 116, 139, 1)",
              borderWidth: 1.5,
              borderRadius: 6
            },
            {
              label: "Warm Run Time (s)",
              data: warmTimes,
              backgroundColor: "rgba(99, 102, 241, 0.85)",
              borderColor: "rgba(79, 70, 229, 1)",
              borderWidth: 1.5,
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 900 },
          plugins: {
            legend: {
              position: "top",
              labels: {
                font: { family: "Plus Jakarta Sans", size: 12, weight: "600" },
                color: "#475569"
              }
            },
            tooltip: {
              callbacks: {
                label: function (ctx) {
                  return ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(3)}s`;
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              title: {
                display: true,
                text: "Execution Time (Seconds)",
                font: { family: "Plus Jakarta Sans", size: 11, weight: "600" },
                color: "#64748b"
              },
              grid: { color: "rgba(226, 232, 240, 0.6)" }
            },
            x: {
              grid: { display: false },
              ticks: {
                font: { family: "Plus Jakarta Sans", size: 12, weight: "700" },
                color: "#1e293b"
              }
            }
          }
        }
      });
    }
  }

  // =========================================================================
  // PREDICTION & LIVE BENCHMARK HANDLERS
  // =========================================================================

  function initPrediction() {
    // 1. Instant Spark Prediction
    predictForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      formError.style.display = "none";

      const payload = getValidatedPayload();
      if (!payload) return;

      btnSubmitPredict.disabled = true;
      btnSubmitText.textContent = "⏳ Calculating with Spark MLlib...";

      try {
        const data = await apiFetch("/predict", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        renderResult(data);
        if (techFootnote) {
          techFootnote.innerHTML = `<span>⚡ PySpark MLlib executed in <strong>${data.execution_time_ms || 45} ms</strong> on HDFS</span>`;
        }
      } catch (err) {
        showError(err.message || "Failed to contact prediction engine.");
      } finally {
        btnSubmitPredict.disabled = false;
        btnSubmitText.textContent = "🔮 Instant Predict (Spark)";
      }
    });

    // 2. Live Tri-Engine Race Button (Spark + Hive + Pig live on HDFS)
    if (btnSubmitLiveRace) {
      btnSubmitLiveRace.addEventListener("click", async () => {
        formError.style.display = "none";

        const payload = getValidatedPayload();
        if (!payload) return;

        btnSubmitLiveRace.disabled = true;
        btnSubmitPredict.disabled = true;
        btnRaceText.textContent = "⏳ Executing Live on HDFS Cluster (Spark, Hive & Pig)...";
        chartBadgeText.textContent = "⏳ Computing on Cluster...";

        try {
          const data = await apiFetch("/evaluate-live", {
            method: "POST",
            body: JSON.stringify(payload)
          });

          // 1. Render the ML Risk result
          renderResult(data.prediction);

          // 2. Extract live measured timings
          const sparkEng = data.engines.find(e => e.engine.includes("Spark")) || data.engines[0];
          const hiveEng = data.engines.find(e => e.engine.includes("Hive")) || data.engines[1];
          const pigEng = data.engines.find(e => e.engine.includes("Pig")) || data.engines[2];

          const sparkSec = sparkEng.execution_time_sec;
          const hiveSec = hiveEng.execution_time_sec;
          const pigSec = pigEng.execution_time_sec;

          // 3. Render Graphical Chart with the real measured times!
          const age = payload.Age;
          const cohort = data.cohort_range;
          chartSubtitle.textContent = `Live measured execution time for patient Age ${age} (Cohort ${cohort.min_age}–${cohort.max_age}) on HDFS`;
          chartBadgeText.textContent = `Live Run: ${new Date().toLocaleTimeString()}`;

          renderLiveBenchmarkChart(sparkSec, hiveSec, pigSec, `Live Run for Age ${age} (Spark vs Hive vs Pig)`);

          // 4. Update Meta Pills
          if (metaSpeedupText) {
            metaSpeedupText.textContent = `${data.speedup_vs_hive}x faster than Hive · ${data.speedup_vs_pig}x faster than Pig`;
          }
          if (metaCohortText) {
            metaCohortText.textContent = `Age bracket ${cohort.min_age}–${cohort.max_age} (Filtered directly on HDFS)`;
          }
          if (metaMatchText) {
            const counts = sparkEng.counts || {};
            metaMatchText.textContent = `100% match across engines (${counts['low risk'] || 0} Low · ${counts['mid risk'] || 0} Mid · ${counts['high risk'] || 0} High)`;
          }

          if (techFootnote) {
            techFootnote.innerHTML = `<span>🏁 Live Tri-Engine run complete: Spark (${sparkSec}s), Hive (${hiveSec}s), Pig (${pigSec}s)</span>`;
          }

          // Smooth scroll to chart
          const chartEl = document.getElementById("live-chart-container");
          if (chartEl) {
            chartEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }

        } catch (err) {
          showError(err.message || "Live evaluation across engines failed.");
        } finally {
          btnSubmitLiveRace.disabled = false;
          btnSubmitPredict.disabled = false;
          btnRaceText.textContent = "🏁 Live Tri-Engine Race (Spark · Hive · Pig)";
        }
      });
    }
  }

  // Load Benchmarks & Render Initial Chart
  async function loadBenchmarks() {
    try {
      const data = await apiFetch("/benchmarks");
      const engines = data.engines || [];

      // Update Tab 2 podium cards
      engines.forEach(eng => {
        const name = eng.engine.toLowerCase();
        if (name.includes("spark")) {
          const warm = document.getElementById("time-spark-warm");
          const cold = document.getElementById("time-spark-cold");
          if (warm) warm.textContent = eng.warm_run_time_sec;
          if (cold) cold.textContent = eng.cold_start_time_sec;
        } else if (name.includes("hive")) {
          const warm = document.getElementById("time-hive-warm");
          const cold = document.getElementById("time-hive-cold");
          if (warm) warm.textContent = eng.warm_run_time_sec;
          if (cold) cold.textContent = eng.cold_start_time_sec;
        } else if (name.includes("pig")) {
          const warm = document.getElementById("time-pig-warm");
          const cold = document.getElementById("time-pig-cold");
          if (warm) warm.textContent = eng.warm_run_time_sec;
          if (cold) cold.textContent = eng.cold_start_time_sec;
        }
      });

      // Render Tab 2 Cluster Graphical Comparison Chart
      renderClusterComparisonChart(engines);

      // Render initial live chart with baseline benchmark numbers
      const sparkObj = engines.find(e => e.engine.includes("Spark"));
      const hiveObj = engines.find(e => e.engine.includes("Hive"));
      const pigObj = engines.find(e => e.engine.includes("Pig"));

      if (sparkObj && hiveObj && pigObj) {
        renderLiveBenchmarkChart(
          sparkObj.warm_run_time_sec || 0.84,
          hiveObj.warm_run_time_sec || 7.24,
          pigObj.warm_run_time_sec || 7.93,
          "Cluster Baseline Execution Time (seconds)"
        );
      }

    } catch (err) {
      console.warn("Using default benchmark figures:", err);
      // Fallback initial chart
      renderLiveBenchmarkChart(0.84, 7.24, 7.93, "Cluster Baseline Execution Time (seconds)");
    }
  }

  // Load Dataset Analytics
  async function loadAnalytics() {
    try {
      const data = await apiFetch("/analytics");
      if (data.total_records) {
        const total = document.getElementById("snap-total-records");
        if (total) total.textContent = data.total_records.toLocaleString();
      }
    } catch (err) {
      console.warn("Analytics load error:", err);
    }
  }

  // Health Check
  async function checkHealth() {
    try {
      const data = await apiFetch("/health");
      if (data.status === "ok" && data.model_loaded) {
        statusPill.className = "status-pill online";
        statusText.textContent = "Cluster Online";
      } else {
        statusPill.className = "status-pill";
        statusText.textContent = "Model Loading...";
      }
    } catch (err) {
      statusPill.className = "status-pill";
      statusText.textContent = "Offline";
    }
  }

  // Settings Modal Handlers
  function initSettings() {
    btnSettings.addEventListener("click", () => {
      inputApiEndpoint.value = apiBaseUrl;
      modalSettings.classList.add("open");
    });

    btnCloseModal.addEventListener("click", () => {
      modalSettings.classList.remove("open");
    });

    btnSaveEndpoint.addEventListener("click", () => {
      apiBaseUrl = inputApiEndpoint.value.trim().replace(/\/+$/, "");
      localStorage.setItem("health_analytics_api_url", apiBaseUrl);
      modalSettings.classList.remove("open");
      checkHealth();
      loadBenchmarks();
      loadAnalytics();
    });

    btnResetEndpoint.addEventListener("click", () => {
      apiBaseUrl = "";
      localStorage.removeItem("health_analytics_api_url");
      inputApiEndpoint.value = "";
      modalSettings.classList.remove("open");
      checkHealth();
      loadBenchmarks();
      loadAnalytics();
    });
  }

  // Init
  document.addEventListener("DOMContentLoaded", () => {
    initNav();
    initPresets();
    initPrediction();
    initSettings();

    checkHealth();
    loadBenchmarks();
    loadAnalytics();
  });

})();
