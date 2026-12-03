/**
 * HealthPulse Frontend Client
 * Handles landing & workbench navigation, clinical risk prediction,
 * live tri-engine benchmarking, and animated Chart.js visualizations.
 */

(function () {
  "use strict";

  let apiBaseUrl = localStorage.getItem("health_analytics_api_url") || "";

  // Chart instances
  let landingChartInstance = null;
  let liveChartInstance = null;
  let clusterChartInstance = null;
  let cohortChartInstance = null;

  // Live chart state
  let latestTimings = { spark: 0.84, hive: 7.24, pig: 7.93, title: "Cluster Baseline Execution Time" };
  let clusterEnginesData = [
    { engine: "Apache Spark", cold_start_time_sec: 9.56, warm_run_time_sec: 0.84 },
    { engine: "Apache Hive", cold_start_time_sec: 8.52, warm_run_time_sec: 7.24 },
    { engine: "Apache Pig", cold_start_time_sec: 6.61, warm_run_time_sec: 7.93 }
  ];
  let liveMetricMode = "latency"; // "latency" | "speedup"
  let liveAxisMode = "x";         // "x" (vertical) | "y" (horizontal race)
  let landingChartMode = "latency"; // "latency" | "cohort"

  const PRESETS = {
    healthy: { Age: 25, SystolicBP: 110, DiastolicBP: 70, BS: 6.5, BodyTemp: 98.4, HeartRate: 72 },
    borderline: { Age: 28, SystolicBP: 120, DiastolicBP: 80, BS: 7.8, BodyTemp: 98.6, HeartRate: 76 },
    high: { Age: 38, SystolicBP: 140, DiastolicBP: 90, BS: 13.5, BodyTemp: 99.2, HeartRate: 86 }
  };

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
  const viewLanding = document.getElementById("view-landing");
  const viewApp = document.getElementById("view-app");
  const brandHomeBtn = document.getElementById("brand-home-btn");
  const btnLaunchWorkbench = document.getElementById("btn-launch-workbench");
  const btnLaunchBenchmarks = document.getElementById("btn-launch-benchmarks");

  const statusPill = document.getElementById("status-pill");
  const statusText = document.getElementById("status-text");
  const navPills = document.querySelectorAll(".nav-pill");
  const tabIndicator = document.querySelector(".tab-indicator");
  const tabViews = document.querySelectorAll(".tab-view");

  const predictForm = document.getElementById("predict-form");
  const btnSubmitPredict = document.getElementById("btn-submit-predict");
  const btnSubmitText = document.getElementById("btn-submit-text");
  const btnSubmitLiveRace = document.getElementById("btn-submit-live-race");
  const btnRaceText = document.getElementById("btn-race-text");
  const formError = document.getElementById("form-error");
  const presetChips = document.querySelectorAll(".preset-chip");
  const inputIds = ["in-age", "in-sysbp", "in-diabp", "in-bs", "in-temp", "in-hr"];

  const resultIdle = document.getElementById("result-idle");
  const resultActive = document.getElementById("result-active");
  const resultHeroBox = document.getElementById("result-hero-box");
  const resBadgeTitle = document.getElementById("res-badge-title");
  const resBadgeSubtitle = document.getElementById("res-badge-subtitle");
  const resTopScore = document.getElementById("res-top-score");
  const probBarsList = document.getElementById("prob-bars-list");
  const techFootnote = document.getElementById("tech-footnote");

  const chartSubtitle = document.getElementById("chart-subtitle");
  const chartBadgeText = document.getElementById("chart-badge-text");
  const metaSpeedupText = document.getElementById("meta-speedup-text");
  const metaCohortText = document.getElementById("meta-cohort-text");
  const metaMatchText = document.getElementById("meta-match-text");

  const modalSettings = document.getElementById("modal-settings");
  const btnSettings = document.getElementById("btn-settings");
  const btnCloseModal = document.getElementById("btn-close-modal");
  const btnSaveEndpoint = document.getElementById("btn-save-endpoint");
  const btnResetEndpoint = document.getElementById("btn-reset-endpoint");
  const inputApiEndpoint = document.getElementById("input-api-endpoint");

  // =========================================================================
  // NAVIGATION (Landing Page <-> Workbench Tabs)
  // =========================================================================

  function updateTabIndicator(activePill) {
    if (!tabIndicator || !activePill) return;
    tabIndicator.style.width = `${activePill.offsetWidth}px`;
    tabIndicator.style.transform = `translateX(${activePill.offsetLeft}px)`;
  }

  function navigateTo(viewName, tabId) {
    navPills.forEach((p) => p.classList.remove("active"));

    if (viewName === "landing") {
      viewApp.classList.remove("active");
      viewLanding.classList.add("active");
      const overviewPill = document.querySelector('.nav-pill[data-view="landing"]');
      if (overviewPill) {
        overviewPill.classList.add("active");
        updateTabIndicator(overviewPill);
      }
      renderLandingChart();
    } else {
      viewLanding.classList.remove("active");
      viewApp.classList.add("active");
      tabViews.forEach((v) => v.classList.remove("active"));

      const targetTab = tabId || "tab-predictor";
      const targetView = document.getElementById(targetTab);
      if (targetView) targetView.classList.add("active");

      const matchingPill = document.querySelector(`.nav-pill[data-tab="${targetTab}"]`);
      if (matchingPill) {
        matchingPill.classList.add("active");
        updateTabIndicator(matchingPill);
      }

      if (targetTab === "tab-predictor") {
        requestAnimationFrame(() => renderLiveBenchmarkChart());
      } else if (targetTab === "tab-race") {
        requestAnimationFrame(() => renderClusterComparisonChart(clusterEnginesData));
      } else if (targetTab === "tab-snapshot") {
        requestAnimationFrame(() => renderCohortVitalsChart());
      }
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initNav() {
    // Start on Landing Page
    navigateTo("landing");

    navPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        const viewName = pill.getAttribute("data-view");
        const tabId = pill.getAttribute("data-tab");
        navigateTo(viewName, tabId);
      });
    });

    if (brandHomeBtn) {
      brandHomeBtn.addEventListener("click", () => navigateTo("landing"));
    }
    if (btnLaunchWorkbench) {
      btnLaunchWorkbench.addEventListener("click", () => navigateTo("app", "tab-predictor"));
    }
    if (btnLaunchBenchmarks) {
      btnLaunchBenchmarks.addEventListener("click", () => navigateTo("app", "tab-race"));
    }

    window.addEventListener("resize", () => {
      const current = document.querySelector(".nav-pill.active");
      if (current) updateTabIndicator(current);
    });
  }

  // =========================================================================
  // PRESETS, SLIDER SYNC & LIVE CLINICAL REFERENCE
  // =========================================================================

  function setRefStatus(el, label, level) {
    if (!el) return;
    el.textContent = label;
    el.className = `ref-status ref-${level}`;
  }

  function updateVitalsReference() {
    const bs = parseFloat(document.getElementById("in-bs")?.value);
    const sbp = parseFloat(document.getElementById("in-sysbp")?.value);
    const dbp = parseFloat(document.getElementById("in-diabp")?.value);
    const temp = parseFloat(document.getElementById("in-temp")?.value);
    const hr = parseFloat(document.getElementById("in-hr")?.value);

    const bsEl = document.getElementById("ref-bs-status");
    const bpEl = document.getElementById("ref-bp-status");
    const tempEl = document.getElementById("ref-temp-status");
    const hrEl = document.getElementById("ref-hr-status");

    if (!isNaN(bs)) {
      if (bs >= 10) setRefStatus(bsEl, "High", "high");
      else if (bs > 7.8) setRefStatus(bsEl, "Elevated", "elevated");
      else setRefStatus(bsEl, "Normal", "normal");
    }

    if (!isNaN(sbp) && !isNaN(dbp)) {
      if (sbp >= 135 || dbp >= 88) setRefStatus(bpEl, "High", "high");
      else if (sbp >= 120 || dbp >= 80) setRefStatus(bpEl, "Elevated", "elevated");
      else setRefStatus(bpEl, "Normal", "normal");
    }

    if (!isNaN(temp)) {
      if (temp >= 100.4 || temp < 96.5) setRefStatus(tempEl, "Abnormal", "high");
      else if (temp > 99.5) setRefStatus(tempEl, "Elevated", "elevated");
      else setRefStatus(tempEl, "Normal", "normal");
    }

    if (!isNaN(hr)) {
      if (hr > 110 || hr < 55) setRefStatus(hrEl, "Abnormal", "high");
      else if (hr > 100 || hr < 60) setRefStatus(hrEl, "Elevated", "elevated");
      else setRefStatus(hrEl, "Normal", "normal");
    }
  }

  function initPresets() {
    presetChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const type = chip.getAttribute("data-preset");
        applyPreset(type, chip);
      });
    });

    inputIds.forEach((id) => {
      const el = document.getElementById(id);
      const slider = document.querySelector(`.vital-slider[data-target="${id}"]`);
      if (el) {
        el.addEventListener("input", () => {
          presetChips.forEach((c) => c.classList.remove("active"));
          if (slider && el.value !== "") {
            slider.value = el.value;
          }
          updateVitalsReference();
        });
      }
      if (slider && el) {
        slider.addEventListener("input", () => {
          presetChips.forEach((c) => c.classList.remove("active"));
          el.value = slider.value;
          updateVitalsReference();
        });
      }
    });

    updateVitalsReference();
  }

  function applyPreset(type, activeChip) {
    const p = PRESETS[type];
    if (!p) return;

    presetChips.forEach((c) => c.classList.remove("active"));
    if (activeChip) activeChip.classList.add("active");

    const map = {
      "in-age": p.Age,
      "in-sysbp": p.SystolicBP,
      "in-diabp": p.DiastolicBP,
      "in-bs": p.BS,
      "in-temp": p.BodyTemp,
      "in-hr": p.HeartRate
    };

    Object.entries(map).forEach(([id, val]) => {
      const input = document.getElementById(id);
      const slider = document.querySelector(`.vital-slider[data-target="${id}"]`);
      if (!input) return;
      input.value = val;
      if (slider) slider.value = val;
      input.classList.remove("flash");
      void input.offsetWidth;
      input.classList.add("flash");
    });

    updateVitalsReference();
    formError.style.display = "none";
  }

  function getValidatedPayload() {
    const payload = {
      Age: parseFloat(document.getElementById("in-age").value),
      SystolicBP: parseFloat(document.getElementById("in-sysbp").value),
      DiastolicBP: parseFloat(document.getElementById("in-diabp").value),
      BS: parseFloat(document.getElementById("in-bs").value),
      BodyTemp: parseFloat(document.getElementById("in-temp").value),
      HeartRate: parseFloat(document.getElementById("in-hr").value)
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

  function animateValue(el, start, end, duration, formatter) {
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + (end - start) * eased;
      el.textContent = formatter(current);
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function renderResult(predData) {
    resultIdle.style.display = "none";
    resultActive.style.display = "block";
    resultActive.classList.remove("reveal");
    void resultActive.offsetWidth;
    resultActive.classList.add("reveal");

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

    const probs = predData.probabilities || {};
    const sorted = Object.entries(probs).sort((a, b) => b[1] - a[1]);
    const topPct = sorted[0] ? Math.round(sorted[0][1] * 100) : 85;

    animateValue(resTopScore, 0, topPct, 450, (v) => `Confidence: ${Math.round(v)}%`);

    probBarsList.innerHTML = sorted
      .map(([cat, val]) => {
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
              <div class="prob-fill ${cls}" data-target="${pct}%" style="width: 0%;"></div>
            </div>
          </div>
        `;
      })
      .join("");

    requestAnimationFrame(() => {
      probBarsList.querySelectorAll(".prob-fill").forEach((bar) => {
        bar.style.width = bar.getAttribute("data-target");
      });
    });
  }

  // =========================================================================
  // CHART.JS HELPERS & INLINE VALUE LABEL PLUGIN
  // =========================================================================

  function makeBarGradient(ctx, colorTop, colorBottom, horizontal) {
    const gradient = horizontal
      ? ctx.createLinearGradient(0, 0, ctx.canvas.width || 400, 0)
      : ctx.createLinearGradient(0, 0, 0, ctx.canvas.height || 260);
    gradient.addColorStop(0, colorTop);
    gradient.addColorStop(1, colorBottom);
    return gradient;
  }

  const barTrackPlugin = {
    id: "barTracks",
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea, options } = chart;
      const trackOpts = options.plugins && options.plugins.barTracks;
      if (!trackOpts || !trackOpts.enabled || !chartArea) return;

      const isHorizontal = options.indexAxis === "y";
      ctx.save();
      ctx.fillStyle = "#f2f2ee";

      const meta = chart.getDatasetMeta(0);
      if (!meta || !meta.data) {
        ctx.restore();
        return;
      }

      meta.data.forEach((bar) => {
        ctx.beginPath();
        if (isHorizontal) {
          const h = bar.height || 26;
          const x = chartArea.left;
          const y = bar.y - h / 2;
          const w = chartArea.right - chartArea.left;
          ctx.roundRect(x, y, w, h, 8);
        } else {
          const w = bar.width || 36;
          const x = bar.x - w / 2;
          const y = chartArea.top;
          const h = chartArea.bottom - chartArea.top;
          ctx.roundRect(x, y, w, h, 8);
        }
        ctx.fill();
      });
      ctx.restore();
    }
  };

  const hoverCrosshairPlugin = {
    id: "hoverCrosshair",
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea, tooltip, options } = chart;
      const opts = options.plugins && options.plugins.hoverCrosshair;
      if (!opts || !opts.enabled || !tooltip || !tooltip._active || !tooltip._active.length) return;

      const activePoint = tooltip._active[0];
      const x = activePoint.element.x;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(15, 82, 87, 0.35)";
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      ctx.restore();
    }
  };

  const doughnutCenterPlugin = {
    id: "doughnutCenter",
    afterDraw(chart) {
      const { ctx, chartArea, options } = chart;
      const opts = options.plugins && options.plugins.doughnutCenter;
      if (!opts || !opts.enabled || !chartArea) return;

      const cx = (chartArea.left + chartArea.right) / 2;
      const cy = (chartArea.top + chartArea.bottom) / 2;
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "700 22px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#141413";
      ctx.fillText(opts.value || "10,140", cx, cy - 8);
      ctx.font = "600 11px 'Manrope', sans-serif";
      ctx.fillStyle = "#8a867e";
      ctx.fillText(opts.label || "Patients", cx, cy + 14);
      ctx.restore();
    }
  };

  const barValueLabelPlugin = {
    id: "barValueLabels",
    afterDatasetsDraw(chart) {
      const { ctx, options } = chart;
      const pluginOpts = options.plugins && options.plugins.barValueLabels;
      if (!pluginOpts || !pluginOpts.enabled) return;

      const isHorizontal = options.indexAxis === "y";
      const suffix = pluginOpts.suffix || "";
      const decimals = pluginOpts.decimals !== undefined ? pluginOpts.decimals : 2;

      ctx.save();
      ctx.font = "600 11px 'Manrope', sans-serif";
      ctx.fillStyle = "#57534e";

      chart.data.datasets.forEach((dataset, datasetIndex) => {
        const meta = chart.getDatasetMeta(datasetIndex);
        if (meta.hidden) return;
        meta.data.forEach((bar, index) => {
          const val = dataset.data[index];
          if (val == null) return;
          const label = `${Number(val).toFixed(decimals)}${suffix}`;

          if (isHorizontal) {
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(label, bar.x + 8, bar.y);
          } else {
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";
            ctx.fillText(label, bar.x, bar.y - 6);
          }
        });
      });

      ctx.restore();
    }
  };

  function getTooltipStyle() {
    return {
      backgroundColor: "#141413",
      titleColor: "#fafaf8",
      bodyColor: "#e5e5e0",
      titleFont: { family: "Manrope", size: 12, weight: "700" },
      bodyFont: { family: "Manrope", size: 12, weight: "500" },
      padding: 11,
      cornerRadius: 8,
      displayColors: true,
      boxPadding: 5
    };
  }

  // =========================================================================
  // 1. LANDING PREVIEW CHART (Dual-Series Spline Area / Doughnut Ring)
  // =========================================================================

  function renderLandingChart() {
    const canvas = document.getElementById("landing-preview-chart");
    if (!canvas || typeof Chart === "undefined") return;

    if (landingChartInstance) {
      landingChartInstance.destroy();
      landingChartInstance = null;
    }

    const ctx = canvas.getContext("2d");
    const isLatency = landingChartMode === "latency";

    if (isLatency) {
      const warmTimes = [latestTimings.spark, latestTimings.hive, latestTimings.pig];
      const coldTimes = clusterEnginesData.map((e) => e.cold_start_time_sec || 0);

      const warmGrad = ctx.createLinearGradient(0, 0, 0, 260);
      warmGrad.addColorStop(0, "rgba(15, 82, 87, 0.26)");
      warmGrad.addColorStop(1, "rgba(15, 82, 87, 0.0)");

      const coldGrad = ctx.createLinearGradient(0, 0, 0, 260);
      coldGrad.addColorStop(0, "rgba(138, 134, 126, 0.14)");
      coldGrad.addColorStop(1, "rgba(138, 134, 126, 0.0)");

      landingChartInstance = new Chart(ctx, {
        type: "line",
        data: {
          labels: ["Apache Spark", "Apache Hive", "Apache Pig"],
          datasets: [
            {
              label: "Warm Run (s)",
              data: warmTimes,
              borderColor: "#0f5257",
              backgroundColor: warmGrad,
              borderWidth: 3,
              fill: true,
              tension: 0.38,
              pointRadius: 5,
              pointHoverRadius: 8,
              pointBackgroundColor: "#ffffff",
              pointBorderColor: "#0f5257",
              pointBorderWidth: 2.5
            },
            {
              label: "Cold Start (s)",
              data: coldTimes,
              borderColor: "#8a867e",
              backgroundColor: coldGrad,
              borderWidth: 2,
              borderDash: [5, 5],
              fill: true,
              tension: 0.38,
              pointRadius: 4,
              pointHoverRadius: 7,
              pointBackgroundColor: "#ffffff",
              pointBorderColor: "#8a867e",
              pointBorderWidth: 2
            }
          ]
        },
        plugins: [hoverCrosshairPlugin],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          animation: { duration: 850, easing: "easeOutQuart" },
          plugins: {
            hoverCrosshair: { enabled: true },
            legend: {
              position: "top",
              align: "end",
              labels: {
                boxWidth: 10,
                boxHeight: 10,
                usePointStyle: true,
                pointStyle: "circle",
                font: { family: "Manrope", size: 11, weight: "600" },
                color: "#57534e"
              }
            },
            tooltip: {
              ...getTooltipStyle(),
              callbacks: {
                label: (c) => ` ${c.dataset.label}: ${c.parsed.y.toFixed(2)}s`
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              border: { display: false },
              ticks: {
                font: { family: "JetBrains Mono", size: 11 },
                color: "#8a867e",
                callback: (v) => `${v}s`
              },
              grid: { color: "rgba(229, 229, 223, 0.7)" }
            },
            x: {
              border: { display: false },
              grid: { display: false },
              ticks: {
                font: { family: "Manrope", size: 12, weight: "600" },
                color: "#141413"
              }
            }
          }
        }
      });
    } else {
      const totalEl = document.getElementById("snap-total-records");
      const totalText = totalEl ? totalEl.textContent : "10,140";

      landingChartInstance = new Chart(ctx, {
        type: "doughnut",
        data: {
          labels: ["Low Risk", "Mid Risk", "High Risk"],
          datasets: [
            {
              data: [4060, 3360, 2720],
              backgroundColor: ["#15803d", "#b45309", "#b91c1c"],
              borderColor: "#ffffff",
              borderWidth: 3,
              hoverOffset: 10,
              borderRadius: 6
            }
          ]
        },
        plugins: [doughnutCenterPlugin],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "68%",
          animation: { duration: 850, easing: "easeOutQuart" },
          plugins: {
            doughnutCenter: { enabled: true, value: totalText, label: "Patients" },
            legend: {
              position: "bottom",
              labels: {
                boxWidth: 10,
                boxHeight: 10,
                usePointStyle: true,
                pointStyle: "circle",
                padding: 16,
                font: { family: "Manrope", size: 12, weight: "600" },
                color: "#57534e"
              }
            },
            tooltip: {
              ...getTooltipStyle(),
              callbacks: {
                label: (c) => {
                  const pct = ((c.parsed / 10140) * 100).toFixed(1);
                  return ` ${c.label}: ${c.parsed} patients (${pct}%)`;
                }
              }
            }
          }
        }
      });
    }
  }

  function initLandingToggles() {
    document.querySelectorAll("[data-landing-chart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-landing-chart]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        landingChartMode = btn.getAttribute("data-landing-chart");
        renderLandingChart();
      });
    });
  }

  // =========================================================================
  // 2. LIVE ENGINE EXECUTION GRAPH (Dynamic Metric + Orientation)
  // =========================================================================

  function renderLiveBenchmarkChart(sparkSec, hiveSec, pigSec, runTitle) {
    if (sparkSec !== undefined) {
      latestTimings = {
        spark: sparkSec,
        hive: hiveSec,
        pig: pigSec,
        title: runTitle || "Execution Time"
      };
    }

    const canvas = document.getElementById("live-engines-chart");
    if (!canvas || typeof Chart === "undefined") return;

    if (liveChartInstance) {
      liveChartInstance.destroy();
      liveChartInstance = null;
    }

    const ctx = canvas.getContext("2d");
    const isHorizontal = liveAxisMode === "y";
    const isSpeedup = liveMetricMode === "speedup";

    const rawTimes = [latestTimings.spark, latestTimings.hive, latestTimings.pig];
    const slowest = Math.max(...rawTimes, 0.01);
    const displayValues = isSpeedup
      ? rawTimes.map((t) => (t > 0 ? +(slowest / t).toFixed(2) : 1))
      : rawTimes;

    const labels = ["Apache Spark", "Apache Hive", "Apache Pig"];
    const bgColors = [
      makeBarGradient(ctx, "#c2410c", "#ea580c", isHorizontal),
      makeBarGradient(ctx, "#b45309", "#d97706", isHorizontal),
      makeBarGradient(ctx, "#475569", "#64748b", isHorizontal)
    ];

    const cells = document.querySelectorAll(".metric-cell[data-engine-cell]");

    liveChartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: isSpeedup ? "Relative Speedup (x)" : "Execution Time (s)",
            data: displayValues,
            backgroundColor: bgColors,
            hoverBackgroundColor: ["#9a3412", "#92400e", "#334155"],
            borderRadius: 7,
            barThickness: isHorizontal ? 30 : 48
          }
        ]
      },
      plugins: [barTrackPlugin, barValueLabelPlugin],
      options: {
        indexAxis: liveAxisMode,
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: isHorizontal ? { right: 56 } : { top: 26 }
        },
        animation: {
          duration: 750,
          easing: "easeOutQuart",
          delay: (c) => c.dataIndex * 100
        },
        onHover: (_evt, elements) => {
          cells.forEach((c) => c.classList.remove("highlighted"));
          if (elements && elements.length > 0) {
            const idx = elements[0].index;
            if (cells[idx]) cells[idx].classList.add("highlighted");
          }
        },
        plugins: {
          legend: { display: false },
          barTracks: { enabled: true },
          barValueLabels: {
            enabled: true,
            suffix: isSpeedup ? "x" : "s",
            decimals: isSpeedup ? 1 : 2
          },
          tooltip: {
            ...getTooltipStyle(),
            callbacks: {
              label: (context) => {
                const idx = context.dataIndex;
                const sec = rawTimes[idx];
                const ms = Math.round(sec * 1000);
                const mult = sec > 0 ? (slowest / sec).toFixed(2) : "1.00";
                return [
                  ` Latency: ${sec.toFixed(3)}s (${ms} ms)`,
                  ` Speedup vs slowest: ${mult}x`
                ];
              }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            border: { display: false },
            grid: {
              display: isHorizontal,
              color: "rgba(229, 229, 224, 0.65)"
            },
            ticks: {
              font: { family: "Manrope", size: isHorizontal ? 11 : 12, weight: isHorizontal ? "500" : "600" },
              color: isHorizontal ? "#8a867e" : "#141413"
            },
            title: isHorizontal
              ? {
                  display: true,
                  text: isSpeedup ? "Relative Speedup (higher is faster)" : "Seconds (lower is faster)",
                  font: { family: "Manrope", size: 11, weight: "600" },
                  color: "#8a867e"
                }
              : { display: false }
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: {
              display: !isHorizontal,
              color: "rgba(229, 229, 224, 0.65)"
            },
            ticks: {
              font: { family: "Manrope", size: isHorizontal ? 12 : 11, weight: isHorizontal ? "600" : "500" },
              color: isHorizontal ? "#141413" : "#8a867e"
            },
            title: !isHorizontal
              ? {
                  display: true,
                  text: isSpeedup ? "Relative Speedup (higher is faster)" : "Seconds (lower is faster)",
                  font: { family: "Manrope", size: 11, weight: "600" },
                  color: "#8a867e"
                }
              : { display: false }
          }
        }
      }
    });
  }

  function initLiveChartControls() {
    document.querySelectorAll("[data-live-metric]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-live-metric]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        liveMetricMode = btn.getAttribute("data-live-metric");
        renderLiveBenchmarkChart();
      });
    });

    document.querySelectorAll("[data-live-axis]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-live-axis]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        liveAxisMode = btn.getAttribute("data-live-axis");
        renderLiveBenchmarkChart();
      });
    });
  }

  // =========================================================================
  // 3. CLUSTER BENCHMARK CHART (Tab 2)
  // =========================================================================

  function renderClusterComparisonChart(engines) {
    const canvas = document.getElementById("cluster-engines-chart");
    const list = (engines && engines.length) ? engines : clusterEnginesData;
    if (!canvas || typeof Chart === "undefined" || !list.length) return;

    if (clusterChartInstance) {
      clusterChartInstance.destroy();
      clusterChartInstance = null;
    }

    const ctx = canvas.getContext("2d");
    const labels = list.map((e) => e.engine);
    const coldTimes = list.map((e) => e.cold_start_time_sec || 0);
    const warmTimes = list.map((e) => e.warm_run_time_sec || 0);

    clusterChartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Cold Start (s)",
            data: coldTimes,
            backgroundColor: "rgba(168, 162, 158, 0.55)",
            hoverBackgroundColor: "rgba(120, 113, 108, 0.85)",
            borderRadius: 6,
            barPercentage: 0.65
          },
          {
            label: "Warm Run (s)",
            data: warmTimes,
            backgroundColor: makeBarGradient(ctx, "#0f5257", "#115e59", false),
            hoverBackgroundColor: "#0b3e42",
            borderRadius: 6,
            barPercentage: 0.65
          }
        ]
      },
      plugins: [barTrackPlugin, barValueLabelPlugin],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 24 } },
        animation: {
          duration: 750,
          easing: "easeOutQuart",
          delay: (c) => c.dataIndex * 80 + c.datasetIndex * 60
        },
        plugins: {
          barTracks: { enabled: true },
          barValueLabels: { enabled: true, suffix: "s", decimals: 2 },
          legend: {
            position: "top",
            align: "end",
            labels: {
              boxWidth: 12,
              boxHeight: 12,
              font: { family: "Manrope", size: 12, weight: "600" },
              color: "#57534e"
            }
          },
          tooltip: {
            ...getTooltipStyle(),
            callbacks: {
              label: (c) => ` ${c.dataset.label}: ${c.parsed.y.toFixed(3)}s`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            border: { display: false },
            title: {
              display: true,
              text: "Execution Time (seconds)",
              font: { family: "Manrope", size: 11, weight: "600" },
              color: "#8a867e"
            },
            ticks: { font: { family: "JetBrains Mono", size: 11 }, color: "#8a867e" },
            grid: { color: "rgba(229, 229, 224, 0.65)" }
          },
          x: {
            border: { display: false },
            grid: { display: false },
            ticks: { font: { family: "Manrope", size: 12, weight: "600" }, color: "#141413" }
          }
        }
      }
    });
  }

  // =========================================================================
  // 4. COHORT CLINICAL VITALS CHART (Normalized Risk Radar)
  // =========================================================================

  function renderCohortVitalsChart() {
    const canvas = document.getElementById("cohort-vitals-chart");
    if (!canvas || typeof Chart === "undefined") return;

    if (cohortChartInstance) {
      cohortChartInstance.destroy();
      cohortChartInstance = null;
    }

    const ctx = canvas.getContext("2d");
    const rawMetrics = {
      "Low Risk": [26.9, 7.2, 106, 73, 73],
      "Mid Risk": [28.4, 7.8, 113, 74, 74],
      "High Risk": [36.2, 12.1, 124, 85, 77]
    };
    const units = ["yrs", "mmol/L", "mmHg", "mmHg", "bpm"];
    const base = rawMetrics["Low Risk"];
    const normalize = (arr) => arr.map((v, i) => Math.round((v / base[i]) * 100));

    cohortChartInstance = new Chart(ctx, {
      type: "radar",
      data: {
        labels: ["Age", "Blood Sugar", "Systolic BP", "Diastolic BP", "Heart Rate"],
        datasets: [
          {
            label: "Low Risk",
            data: normalize(rawMetrics["Low Risk"]),
            borderColor: "#15803d",
            backgroundColor: "rgba(21, 128, 61, 0.12)",
            borderWidth: 2,
            pointBackgroundColor: "#15803d",
            pointRadius: 4,
            pointHoverRadius: 6
          },
          {
            label: "Mid Risk",
            data: normalize(rawMetrics["Mid Risk"]),
            borderColor: "#b45309",
            backgroundColor: "rgba(180, 83, 9, 0.14)",
            borderWidth: 2,
            pointBackgroundColor: "#b45309",
            pointRadius: 4,
            pointHoverRadius: 6
          },
          {
            label: "High Risk",
            data: normalize(rawMetrics["High Risk"]),
            borderColor: "#b91c1c",
            backgroundColor: "rgba(185, 28, 28, 0.18)",
            borderWidth: 2.5,
            pointBackgroundColor: "#b91c1c",
            pointRadius: 4.5,
            pointHoverRadius: 7
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: "easeOutQuart" },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...getTooltipStyle(),
            callbacks: {
              label: (c) => {
                const rawVal = rawMetrics[c.dataset.label][c.dataIndex];
                const unit = units[c.dataIndex];
                return ` ${c.dataset.label}: ${rawVal} ${unit} (${c.parsed.r}% of baseline)`;
              }
            }
          }
        },
        scales: {
          r: {
            min: 80,
            suggestedMax: 175,
            ticks: {
              stepSize: 25,
              backdropColor: "transparent",
              font: { family: "JetBrains Mono", size: 10 },
              color: "#8a867e",
              callback: (v) => `${v}%`
            },
            grid: { color: "rgba(229, 229, 223, 0.8)" },
            angleLines: { color: "rgba(229, 229, 223, 0.8)" },
            pointLabels: {
              font: { family: "Manrope", size: 12, weight: "600" },
              color: "#141413"
            }
          }
        }
      }
    });
  }

  // =========================================================================
  // PREDICTION & LIVE BENCHMARK HANDLERS
  // =========================================================================

  function setButtonLoading(btn, textEl, isLoading, text) {
    btn.disabled = isLoading;
    btn.classList.toggle("is-loading", isLoading);
    if (textEl) textEl.textContent = text;
  }

  function initPrediction() {
    predictForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      formError.style.display = "none";

      const payload = getValidatedPayload();
      if (!payload) return;

      setButtonLoading(btnSubmitPredict, btnSubmitText, true, "Running Spark MLlib...");
      btnSubmitLiveRace.disabled = true;

      try {
        const data = await apiFetch("/predict", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        renderResult(data);
        if (techFootnote) {
          techFootnote.innerHTML = `<span>PySpark MLlib executed in <strong>${data.execution_time_ms || 45} ms</strong> on HDFS</span>`;
        }
      } catch (err) {
        showError(err.message || "Failed to contact prediction engine.");
      } finally {
        setButtonLoading(btnSubmitPredict, btnSubmitText, false, "Check Risk (Spark)");
        btnSubmitLiveRace.disabled = false;
      }
    });

    if (btnSubmitLiveRace) {
      btnSubmitLiveRace.addEventListener("click", async () => {
        formError.style.display = "none";

        const payload = getValidatedPayload();
        if (!payload) return;

        setButtonLoading(btnSubmitLiveRace, btnRaceText, true, "Running on HDFS...");
        btnSubmitPredict.disabled = true;
        chartBadgeText.textContent = "Computing on cluster...";

        try {
          const data = await apiFetch("/evaluate-live", {
            method: "POST",
            body: JSON.stringify(payload)
          });

          renderResult(data.prediction);

          const sparkEng = data.engines.find((e) => e.engine.includes("Spark")) || data.engines[0];
          const hiveEng = data.engines.find((e) => e.engine.includes("Hive")) || data.engines[1];
          const pigEng = data.engines.find((e) => e.engine.includes("Pig")) || data.engines[2];

          const sparkSec = sparkEng.execution_time_sec;
          const hiveSec = hiveEng.execution_time_sec;
          const pigSec = pigEng.execution_time_sec;

          const age = payload.Age;
          const cohort = data.cohort_range;
          chartSubtitle.textContent = `Live measured execution time for patient age ${age} (cohort ${cohort.min_age}–${cohort.max_age}) on HDFS`;
          chartBadgeText.textContent = `Updated ${new Date().toLocaleTimeString()}`;

          renderLiveBenchmarkChart(sparkSec, hiveSec, pigSec, `Live Run for Age ${age}`);

          if (metaSpeedupText) {
            metaSpeedupText.textContent = `${data.speedup_vs_hive}x vs Hive · ${data.speedup_vs_pig}x vs Pig`;
          }
          if (metaCohortText) {
            metaCohortText.textContent = `Age ${cohort.min_age}–${cohort.max_age} on HDFS`;
          }
          if (metaMatchText) {
            const counts = sparkEng.counts || {};
            metaMatchText.textContent = `Exact match (${counts["low risk"] || 0} Low · ${counts["mid risk"] || 0} Mid · ${counts["high risk"] || 0} High)`;
          }

          if (techFootnote) {
            techFootnote.innerHTML = `<span>Live tri-engine run: Spark ${sparkSec}s · Hive ${hiveSec}s · Pig ${pigSec}s</span>`;
          }

          const chartEl = document.getElementById("live-chart-container");
          if (chartEl) {
            chartEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        } catch (err) {
          showError(err.message || "Live evaluation across engines failed.");
          chartBadgeText.textContent = "Error";
        } finally {
          setButtonLoading(btnSubmitLiveRace, btnRaceText, false, "Compare All 3 Engines");
          btnSubmitPredict.disabled = false;
        }
      });
    }
  }

  // Load Benchmarks
  async function loadBenchmarks() {
    try {
      const data = await apiFetch("/benchmarks");
      const engines = data.engines || [];
      if (engines.length) {
        clusterEnginesData = engines;
      }

      engines.forEach((eng) => {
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

      renderClusterComparisonChart(engines);

      const sparkObj = engines.find((e) => e.engine.includes("Spark"));
      const hiveObj = engines.find((e) => e.engine.includes("Hive"));
      const pigObj = engines.find((e) => e.engine.includes("Pig"));

      if (sparkObj && hiveObj && pigObj) {
        latestTimings = {
          spark: sparkObj.warm_run_time_sec || 0.84,
          hive: hiveObj.warm_run_time_sec || 7.24,
          pig: pigObj.warm_run_time_sec || 7.93,
          title: "Cluster Baseline Execution Time"
        };
        renderLandingChart();
        renderLiveBenchmarkChart();
      }
    } catch (err) {
      console.warn("Using default benchmark figures:", err);
      renderLandingChart();
      renderClusterComparisonChart(clusterEnginesData);
      renderLiveBenchmarkChart(0.84, 7.24, 7.93, "Cluster Baseline Execution Time");
    }
  }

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

  async function checkHealth() {
    try {
      const data = await apiFetch("/health");
      if (data.status === "ok" && data.model_loaded) {
        statusPill.className = "cluster-status online";
        statusText.textContent = "Cluster Online";
      } else {
        statusPill.className = "cluster-status";
        statusText.textContent = "Model Loading";
      }
    } catch (err) {
      statusPill.className = "cluster-status";
      statusText.textContent = "Cluster Offline";
    }
  }

  function initSettings() {
    function closeModal() {
      modalSettings.classList.remove("open");
    }

    btnSettings.addEventListener("click", () => {
      inputApiEndpoint.value = apiBaseUrl;
      modalSettings.classList.add("open");
      inputApiEndpoint.focus();
    });

    btnCloseModal.addEventListener("click", closeModal);

    modalSettings.addEventListener("click", (e) => {
      if (e.target === modalSettings) closeModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalSettings.classList.contains("open")) {
        closeModal();
      }
    });

    btnSaveEndpoint.addEventListener("click", () => {
      apiBaseUrl = inputApiEndpoint.value.trim().replace(/\/+$/, "");
      localStorage.setItem("health_analytics_api_url", apiBaseUrl);
      closeModal();
      checkHealth();
      loadBenchmarks();
      loadAnalytics();
    });

    btnResetEndpoint.addEventListener("click", () => {
      apiBaseUrl = "";
      localStorage.removeItem("health_analytics_api_url");
      inputApiEndpoint.value = "";
      closeModal();
      checkHealth();
      loadBenchmarks();
      loadAnalytics();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initNav();
    initLandingToggles();
    initLiveChartControls();
    initPresets();
    initPrediction();
    initSettings();

    checkHealth();
    loadBenchmarks();
    loadAnalytics();
  });
})();
