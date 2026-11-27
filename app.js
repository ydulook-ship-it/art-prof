/**
 * art.prof — Reference Study, Value & Pigment Analyzer
 * 100% client-side canvas studio engine. Zero external runtime dependencies.
 */
(function () {
  "use strict";

  const CFG = window.ART_PROF_CONFIG || {};
  const Pigments = window.ArtProfPigments;

  // ---------------------------------------------------------------------------
  // Application State
  // ---------------------------------------------------------------------------
  const state = {
    mode: "original", // original | grayscale | value | notan | edges
    valueSteps: 5,
    notanTones: 2, // 2 | 3
    notanThreshold: 118,
    edgeStrength: 55,
    squintBlur: 0,
    splitCompare: false,
    splitRatio: 0.5,
    grid: "none", // none | thirds | grid4 | grid6 | grid8 | golden | armature | plumb
    gridColor: "light", // light | dark | accent
    gridOpacity: 0.65,
    flipH: false,
    flipV: false,
    medium: "oil", // oil | watercolor
    theme: localStorage.getItem("artprof_theme") || "light",
    isPro: localStorage.getItem("artprof_pro") === "1",

    // Loaded references (supports batch queue for timed practice)
    images: [],
    activeImageIndex: 0,
    sourceCanvas: document.createElement("canvas"),
    blurCanvas: document.createElement("canvas"),
    originalPixels: null,
    width: 0,
    height: 0,

    // Sampled color & palette
    sampleNormX: 0.39,
    sampleNormY: 0.45,
    sampledRgb: { r: 194, g: 132, b: 44 },
    activeRecipe: null,
    dominantPalette: [],
    savedSwatches: [],
    tonalStats: { bins: new Array(10).fill(0), darkPct: 0, midPct: 0, lightPct: 0, diagnosis: "" },

    // Study Timer
    timerDuration: 120,
    timerRemaining: 120,
    timerRunning: false,
    timerIntervalId: null,
    timerSound: true,
    timerAutoFlip: false,
    studiesCompleted: parseInt(localStorage.getItem("artprof_studies") || "0", 10),
  };

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const el = {
    canvas: document.getElementById("studio-canvas"),
    canvasFrame: document.getElementById("canvas-frame"),
    canvasInner: document.getElementById("canvas-inner"),
    splitHandle: document.getElementById("split-handle"),
    samplePin: document.getElementById("sample-pin"),
    fileInput: document.getElementById("file-input"),
    uploadBtn: document.getElementById("btn-upload"),
    sampleResetBtn: document.getElementById("btn-load-sample"),
    exportBtn: document.getElementById("btn-export-sheet"),
    proBtn: document.getElementById("btn-open-pro"),
    themeBtn: document.getElementById("btn-theme-toggle"),

    // Mode & transform controls
    modeButtons: document.querySelectorAll("[data-mode]"),
    flipHBtn: document.getElementById("btn-flip-h"),
    flipVBtn: document.getElementById("btn-flip-v"),
    splitBtn: document.getElementById("btn-split-compare"),

    // Tabs
    tabButtons: document.querySelectorAll("[data-tab]"),
    tabPanes: document.querySelectorAll("[data-pane]"),

    // Value & Structure sliders
    valueControls: document.getElementById("controls-value"),
    notanControls: document.getElementById("controls-notan"),
    edgeControls: document.getElementById("controls-edges"),
    valueStepsSlider: document.getElementById("slider-value-steps"),
    valueStepsReadout: document.getElementById("readout-value-steps"),
    notanToneBtns: document.querySelectorAll("[data-notan-tones]"),
    notanThreshSlider: document.getElementById("slider-notan-threshold"),
    notanThreshReadout: document.getElementById("readout-notan-threshold"),
    edgeStrengthSlider: document.getElementById("slider-edge-strength"),
    edgeStrengthReadout: document.getElementById("readout-edge-strength"),
    squintSlider: document.getElementById("slider-squint"),
    squintReadout: document.getElementById("readout-squint"),

    // Grid controls
    gridButtons: document.querySelectorAll("[data-grid]"),
    gridColorButtons: document.querySelectorAll("[data-grid-color]"),
    gridOpacitySlider: document.getElementById("slider-grid-opacity"),
    gridOpacityReadout: document.getElementById("readout-grid-opacity"),

    // Histogram
    histBars: document.getElementById("histogram-bars"),
    darkPct: document.getElementById("stat-dark-pct"),
    midPct: document.getElementById("stat-mid-pct"),
    lightPct: document.getElementById("stat-light-pct"),
    tonalDiagnosis: document.getElementById("tonal-diagnosis"),

    // Pigment panel
    mediumButtons: document.querySelectorAll("[data-medium]"),
    swatchTargetBar: document.getElementById("swatch-target-bar"),
    swatchTargetHex: document.getElementById("swatch-target-hex"),
    swatchMixedBar: document.getElementById("swatch-mixed-bar"),
    swatchMixedHex: document.getElementById("swatch-mixed-hex"),
    metricMunsell: document.getElementById("metric-munsell"),
    metricTemp: document.getElementById("metric-temp"),
    metricMatch: document.getElementById("metric-match"),
    recipeList: document.getElementById("recipe-list"),
    saveSwatchBtn: document.getElementById("btn-save-swatch"),
    dominantPalette: document.getElementById("dominant-palette"),
    savedSwatches: document.getElementById("saved-swatches"),
    supplyBox: document.getElementById("supply-box"),
    supplyList: document.getElementById("supply-list"),
    affiliateNote: document.getElementById("affiliate-note"),

    // Timer panel
    timerClock: document.getElementById("timer-clock"),
    timerSub: document.getElementById("timer-sub"),
    timerHud: document.getElementById("timer-hud"),
    timerHudText: document.getElementById("timer-hud-text"),
    timerPresetBtns: document.querySelectorAll("[data-duration]"),
    timerStartBtn: document.getElementById("btn-timer-start"),
    timerResetBtn: document.getElementById("btn-timer-reset"),
    timerNextBtn: document.getElementById("btn-timer-next"),
    timerSoundCheck: document.getElementById("check-timer-sound"),
    timerAutoFlipCheck: document.getElementById("check-timer-autoflip"),
    queueStrip: document.getElementById("queue-strip"),
    queueCount: document.getElementById("queue-count"),
    studiesCount: document.getElementById("studies-count"),

    // Sponsor & Modal & Toast
    sponsorStrip: document.getElementById("sponsor-strip"),
    sponsorBadge: document.getElementById("sponsor-badge"),
    sponsorLink: document.getElementById("sponsor-link"),
    proModal: document.getElementById("pro-modal"),
    proModalClose: document.getElementById("btn-close-pro"),
    proBuyBtn: document.getElementById("btn-pro-checkout"),
    proPreviewBtn: document.getElementById("btn-pro-preview"),
    proTipBtn: document.getElementById("btn-tip-jar"),
    proPriceLabel: document.getElementById("pro-price-label"),
    toast: document.getElementById("toast"),
  };

  const ctx = el.canvas.getContext("2d", { willReadFrequently: true });
  let toastTimer = null;

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("is-visible");
    }, 2400);
  }

  function formatTime(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function playStudioChime() {
    if (!state.timerSound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ac = new AudioCtx();
      const now = ac.currentTime;
      [528, 792].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.0001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.9);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.95);
      });
    } catch (_) {
      // Audio blocked or unsupported
    }
  }

  // ---------------------------------------------------------------------------
  // Theme & Config Initialization
  // ---------------------------------------------------------------------------
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("artprof_theme", theme);
    el.themeBtn.textContent = theme === "dark" ? "☀" : "☾";
    el.themeBtn.setAttribute(
      "title",
      theme === "dark" ? "Switch to Archival Light Mode" : "Switch to Studio Dark Mode"
    );
  }

  function initConfigUI() {
    if (CFG.sponsor && CFG.sponsor.enabled) {
      el.sponsorBadge.textContent = CFG.sponsor.badge || "Partner";
      el.sponsorLink.textContent = CFG.sponsor.text;
      el.sponsorLink.href = CFG.sponsor.url || "#";
      el.sponsorStrip.classList.add("is-visible");
    }

    if (CFG.affiliates && CFG.affiliates.disclosureText) {
      el.affiliateNote.textContent = CFG.affiliates.disclosureText;
    }

    if (CFG.affiliates && CFG.affiliates.enabled === false) {
      el.supplyBox.style.display = "none";
    }

    if (CFG.monetization) {
      if (CFG.monetization.proPriceLabel) {
        el.proPriceLabel.textContent = CFG.monetization.proPriceLabel;
      }
      if (!CFG.monetization.proCheckoutUrl) {
        el.proBuyBtn.textContent = `Get ${CFG.monetization.proName || "Atelier Pro"} (${CFG.monetization.proPriceLabel || "$14"})`;
      }
      if (CFG.monetization.tipJarUrl) {
        el.proTipBtn.href = CFG.monetization.tipJarUrl;
        el.proTipBtn.style.display = "inline-flex";
      } else {
        el.proTipBtn.style.display = "none";
      }
      if (!CFG.monetization.allowLocalPreviewUnlock) {
        el.proPreviewBtn.style.display = "none";
      }
    }

    updateProBadge();
  }

  function updateProBadge() {
    if (state.isPro) {
      el.proBtn.textContent = "Atelier Pro ✓";
      el.proBtn.classList.remove("btn-primary");
    } else {
      el.proBtn.textContent = "Atelier Pro";
    }
  }

  // ---------------------------------------------------------------------------
  // Image Loading & Source Preparation
  // ---------------------------------------------------------------------------
  function loadImageFromSrc(src, label, replaceQueue) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = function () {
      const item = { img, src, label: label || "Reference Study" };
      if (replaceQueue) {
        state.images = [item];
        state.activeImageIndex = 0;
      } else {
        state.images.push(item);
        state.activeImageIndex = state.images.length - 1;
      }
      activateImage(state.activeImageIndex);
      renderQueue();
    };
    img.onerror = function () {
      showToast("Could not load that image. Try a JPG, PNG, or WebP file.");
    };
    img.src = src;
  }

  function handleFileList(files) {
    const valid = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!valid.length) {
      showToast("Please drop or select image files (JPG, PNG, WebP).");
      return;
    }

    // Replace sample image on first upload
    const replacingSample =
      state.images.length === 1 && state.images[0].isSample;
    if (replacingSample) {
      state.images = [];
    }

    let loadedCount = 0;
    valid.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          state.images.push({
            img,
            src: ev.target.result,
            label: file.name,
            isSample: false,
          });
          loadedCount++;
          if (loadedCount === 1) {
            state.activeImageIndex = state.images.length - 1;
            activateImage(state.activeImageIndex);
          }
          renderQueue();
          if (loadedCount === valid.length) {
            showToast(
              valid.length > 1
                ? `Loaded ${valid.length} references into your study queue`
                : `Loaded ${file.name}`
            );
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function activateImage(index) {
    if (!state.images[index]) return;
    state.activeImageIndex = index;
    const img = state.images[index].img;

    const maxDim = 1200;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (Math.max(w, h) > maxDim) {
      const scale = maxDim / Math.max(w, h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    state.width = w;
    state.height = h;
    el.canvas.width = w;
    el.canvas.height = h;
    state.sourceCanvas.width = w;
    state.sourceCanvas.height = h;
    state.blurCanvas.width = w;
    state.blurCanvas.height = h;

    rebuildSourceBuffer();
    computeHistogramAndPalette();
    sampleColorAt(state.sampleNormX, state.sampleNormY, false);
    renderCanvas();
    renderQueue();
  }

  function rebuildSourceBuffer() {
    const sctx = state.sourceCanvas.getContext("2d", { willReadFrequently: true });
    const img = state.images[state.activeImageIndex].img;
    sctx.save();
    sctx.clearRect(0, 0, state.width, state.height);
    sctx.translate(
      state.flipH ? state.width : 0,
      state.flipV ? state.height : 0
    );
    sctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
    sctx.drawImage(img, 0, 0, state.width, state.height);
    sctx.restore();
    state.originalPixels = sctx.getImageData(0, 0, state.width, state.height);
  }

  // ---------------------------------------------------------------------------
  // Image Analysis Processing Pipeline
  // ---------------------------------------------------------------------------
  function getWorkingPixels() {
    if (state.squintBlur <= 0) {
      return state.originalPixels;
    }
    const bctx = state.blurCanvas.getContext("2d", { willReadFrequently: true });
    bctx.save();
    bctx.clearRect(0, 0, state.width, state.height);
    bctx.filter = `blur(${state.squintBlur}px)`;
    bctx.drawImage(state.sourceCanvas, 0, 0);
    bctx.restore();
    return bctx.getImageData(0, 0, state.width, state.height);
  }

  function computeProcessedImageData(mode, srcImgData) {
    const w = srcImgData.width;
    const h = srcImgData.height;
    const src = srcImgData.data;
    const out = new ImageData(w, h);
    const dst = out.data;

    if (mode === "original") {
      dst.set(src);
      return out;
    }

    if (mode === "grayscale") {
      for (let i = 0; i < src.length; i += 4) {
        const y = Math.round(
          0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2]
        );
        dst[i] = y;
        dst[i + 1] = y;
        dst[i + 2] = y;
        dst[i + 3] = 255;
      }
      return out;
    }

    if (mode === "value") {
      const steps = state.valueSteps;
      for (let i = 0; i < src.length; i += 4) {
        const lum =
          0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2];
        const band = Math.min(steps - 1, Math.floor((lum / 256) * steps));
        const t = band / Math.max(1, steps - 1);
        // Subtle archival warm charcoal-to-paper ramp
        dst[i] = Math.round(18 + t * (246 - 18));
        dst[i + 1] = Math.round(17 + t * (243 - 17));
        dst[i + 2] = Math.round(16 + t * (236 - 16));
        dst[i + 3] = 255;
      }
      return out;
    }

    if (mode === "notan") {
      const thresh = state.notanThreshold;
      if (state.notanTones === 2) {
        for (let i = 0; i < src.length; i += 4) {
          const lum =
            0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2];
          if (lum >= thresh) {
            dst[i] = 246;
            dst[i + 1] = 243;
            dst[i + 2] = 236;
          } else {
            dst[i] = 20;
            dst[i + 1] = 19;
            dst[i + 2] = 18;
          }
          dst[i + 3] = 255;
        }
      } else {
        const lowT = Math.max(15, thresh - 38);
        const highT = Math.min(240, thresh + 38);
        for (let i = 0; i < src.length; i += 4) {
          const lum =
            0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2];
          if (lum >= highT) {
            dst[i] = 246;
            dst[i + 1] = 243;
            dst[i + 2] = 236;
          } else if (lum >= lowT) {
            dst[i] = 136;
            dst[i + 1] = 130;
            dst[i + 2] = 122;
          } else {
            dst[i] = 20;
            dst[i + 1] = 19;
            dst[i + 2] = 18;
          }
          dst[i + 3] = 255;
        }
      }
      return out;
    }

    if (mode === "edges") {
      // Fast Sobel contour map rendered like graphite on rag paper
      const lumBuf = new Uint8Array(w * h);
      for (let p = 0, i = 0; p < lumBuf.length; p++, i += 4) {
        lumBuf[p] = Math.round(
          0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2]
        );
      }

      const gain = state.edgeStrength / 32;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
            dst[idx] = 246;
            dst[idx + 1] = 243;
            dst[idx + 2] = 236;
            dst[idx + 3] = 255;
            continue;
          }
          const tl = lumBuf[(y - 1) * w + (x - 1)];
          const tc = lumBuf[(y - 1) * w + x];
          const tr = lumBuf[(y - 1) * w + (x + 1)];
          const ml = lumBuf[y * w + (x - 1)];
          const mr = lumBuf[y * w + (x + 1)];
          const bl = lumBuf[(y + 1) * w + (x - 1)];
          const bc = lumBuf[(y + 1) * w + x];
          const br = lumBuf[(y + 1) * w + (x + 1)];

          const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const mag = Math.min(255, Math.sqrt(gx * gx + gy * gy) * gain);
          const t = 1 - mag / 255;
          dst[idx] = Math.round(24 + t * (246 - 24));
          dst[idx + 1] = Math.round(22 + t * (243 - 22));
          dst[idx + 2] = Math.round(20 + t * (236 - 20));
          dst[idx + 3] = 255;
        }
      }
      return out;
    }

    dst.set(src);
    return out;
  }

  function renderCanvas() {
    if (!state.originalPixels) return;

    const working = getWorkingPixels();
    const processed = computeProcessedImageData(state.mode, working);

    if (state.splitCompare && state.mode !== "original") {
      // Draw Original on left, Processed on right
      const splitPx = Math.round(state.width * state.splitRatio);
      ctx.putImageData(state.originalPixels, 0, 0);

      const tmp = document.createElement("canvas");
      tmp.width = state.width;
      tmp.height = state.height;
      tmp.getContext("2d").putImageData(processed, 0, 0);

      ctx.save();
      ctx.beginPath();
      ctx.rect(splitPx, 0, state.width - splitPx, state.height);
      ctx.clip();
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();

      el.splitHandle.style.left = `${state.splitRatio * 100}%`;
      el.splitHandle.classList.add("is-visible");
    } else {
      ctx.putImageData(processed, 0, 0);
      el.splitHandle.classList.remove("is-visible");
    }

    drawGridOverlay(ctx, state.width, state.height);
    updateSamplePinPosition();
  }

  function drawGridOverlay(targetCtx, w, h) {
    if (state.grid === "none") return;

    const colorMap = {
      light: `rgba(255, 255, 255, ${state.gridOpacity})`,
      dark: `rgba(20, 18, 16, ${state.gridOpacity})`,
      accent: `rgba(209, 76, 44, ${state.gridOpacity})`,
    };

    targetCtx.save();
    targetCtx.strokeStyle = colorMap[state.gridColor] || colorMap.light;
    targetCtx.lineWidth = Math.max(1, Math.round(Math.min(w, h) / 650));

    const line = (x1, y1, x2, y2) => {
      targetCtx.beginPath();
      targetCtx.moveTo(x1, y1);
      targetCtx.lineTo(x2, y2);
      targetCtx.stroke();
    };

    if (state.grid === "thirds") {
      line(w / 3, 0, w / 3, h);
      line((2 * w) / 3, 0, (2 * w) / 3, h);
      line(0, h / 3, w, h / 3);
      line(0, (2 * h) / 3, w, (2 * h) / 3);
    } else if (state.grid === "grid4" || state.grid === "grid6" || state.grid === "grid8") {
      const n = parseInt(state.grid.replace("grid", ""), 10);
      for (let i = 1; i < n; i++) {
        line((w * i) / n, 0, (w * i) / n, h);
        line(0, (h * i) / n, w, (h * i) / n);
      }
    } else if (state.grid === "golden") {
      const phi1 = 0.381966;
      const phi2 = 0.618034;
      line(w * phi1, 0, w * phi1, h);
      line(w * phi2, 0, w * phi2, h);
      line(0, h * phi1, w, h * phi1);
      line(0, h * phi2, w, h * phi2);
    } else if (state.grid === "armature") {
      // Dynamic Symmetry / Baroque Armature
      line(0, 0, w, h);
      line(w, 0, 0, h);
      line(w / 2, 0, w / 2, h);
      line(0, h / 2, w, h / 2);
      // Reciprocal lines
      const rx = (h * h) / w;
      if (rx < w) {
        line(0, h, rx, 0);
        line(w, h, w - rx, 0);
        line(0, 0, rx, h);
        line(w, 0, w - rx, h);
      }
    } else if (state.grid === "plumb") {
      line(w / 2, 0, w / 2, h);
      line(0, h / 2, w, h / 2);
      // Subtle quarter ticks
      const tick = Math.min(w, h) * 0.025;
      [0.25, 0.75].forEach((f) => {
        line(w * f, h / 2 - tick, w * f, h / 2 + tick);
        line(w / 2 - tick, h * f, w / 2 + tick, h * f);
      });
    }

    targetCtx.restore();
  }

  // ---------------------------------------------------------------------------
  // Value Histogram & Dominant Palette Extraction
  // ---------------------------------------------------------------------------
  function computeHistogramAndPalette() {
    if (!state.originalPixels) return;
    const data = state.originalPixels.data;
    const bins = new Array(10).fill(0);
    let total = 0;

    // Stride sampling for instant speed even on 1200px images
    const colorBuckets = new Map();
    const step = 4 * 4;
    for (let i = 0; i < data.length; i += step) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const bin = Math.min(9, Math.floor((lum / 256) * 10));
      bins[bin]++;
      total++;

      // 5-bit color quantization for palette extraction
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      let entry = colorBuckets.get(key);
      if (!entry) {
        entry = { rSum: 0, gSum: 0, bSum: 0, count: 0 };
        colorBuckets.set(key, entry);
      }
      entry.rSum += r;
      entry.gSum += g;
      entry.bSum += b;
      entry.count++;
    }

    const dark = bins[0] + bins[1] + bins[2];
    const mid = bins[3] + bins[4] + bins[5] + bins[6];
    const light = bins[7] + bins[8] + bins[9];

    const darkPct = Math.round((dark / total) * 100);
    const midPct = Math.round((mid / total) * 100);
    const lightPct = Math.max(0, 100 - darkPct - midPct);

    let diagnosis = "Balanced Full-Range — clear separation across darks, midtones, and lights.";
    if (darkPct >= 58) {
      diagnosis = "Low-Key Chiaroscuro — dominant dark massing; protect your small light accents.";
    } else if (lightPct >= 52) {
      diagnosis = "High-Key Luminous — light-dominant design; reserve deep darks for focal anchors.";
    } else if (midPct >= 58) {
      diagnosis = "Mid-Key Atmospheric — subtle tonal harmony; watch value edges carefully.";
    }

    state.tonalStats = { bins, darkPct, midPct, lightPct, diagnosis };
    renderHistogram();

    // Extract 5 well-separated dominant colors (prioritizing distinct hues/values)
    const sorted = Array.from(colorBuckets.values())
      .map((e) => {
        const r = Math.round(e.rSum / e.count);
        const g = Math.round(e.gSum / e.count);
        const b = Math.round(e.bSum / e.count);
        const hsl = Pigments.rgbToHsl(r, g, b);
        // Gentle boost to chromatic studio colors so not all 5 chips are black/gray
        const score = e.count * (1 + (hsl.s / 100) * 1.4);
        return { r, g, b, lab: Pigments.rgbToLab(r, g, b), score };
      })
      .sort((a, b) => b.score - a.score);

    const chosen = [];
    for (let i = 0; i < sorted.length && chosen.length < 5; i++) {
      const cand = sorted[i];
      const tooClose = chosen.some((c) => {
        const dL = c.lab[0] - cand.lab[0];
        const da = c.lab[1] - cand.lab[1];
        const db = c.lab[2] - cand.lab[2];
        return Math.sqrt(dL * dL + da * da + db * db) < 18;
      });
      if (!tooClose) chosen.push(cand);
    }

    state.dominantPalette = chosen.map((c) => ({
      r: c.r,
      g: c.g,
      b: c.b,
      hex: Pigments.rgbToHex(c.r, c.g, c.b),
    }));
    renderDominantPalette();
  }

  function renderHistogram() {
    const { bins, darkPct, midPct, lightPct, diagnosis } = state.tonalStats;
    const maxBin = Math.max(1, ...bins);

    el.histBars.innerHTML = "";
    bins.forEach((val, idx) => {
      const col = document.createElement("div");
      col.className = "hist-col";
      const bar = document.createElement("div");
      bar.className = "hist-bar";
      const pct = Math.max(5, Math.round((val / maxBin) * 100));
      bar.style.height = `${pct}%`;
      // Shade each bar according to its Munsell value zone
      const shade = Math.round(28 + (idx / 9) * 200);
      bar.style.backgroundColor = `rgb(${shade}, ${shade - 2}, ${shade - 6})`;
      bar.title = `Value V${idx + 1}: ${Math.round((val / bins.reduce((a, b) => a + b, 1)) * 100)}%`;
      col.appendChild(bar);
      el.histBars.appendChild(col);
    });

    el.darkPct.textContent = `${darkPct}%`;
    el.midPct.textContent = `${midPct}%`;
    el.lightPct.textContent = `${lightPct}%`;
    el.tonalDiagnosis.textContent = diagnosis;
  }

  // ---------------------------------------------------------------------------
  // Color Sampling & Pigment Recipe UI
  // ---------------------------------------------------------------------------
  function sampleColorAt(normX, normY, switchToPigmentTab) {
    if (!state.originalPixels) return;
    state.sampleNormX = Math.max(0, Math.min(1, normX));
    state.sampleNormY = Math.max(0, Math.min(1, normY));

    const px = Math.min(state.width - 1, Math.floor(state.sampleNormX * state.width));
    const py = Math.min(state.height - 1, Math.floor(state.sampleNormY * state.height));

    // Average a 5x5 studio patch so film grain doesn't skew color sampling
    const data = state.originalPixels.data;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const sx = Math.max(0, Math.min(state.width - 1, px + dx));
        const sy = Math.max(0, Math.min(state.height - 1, py + dy));
        const idx = (sy * state.width + sx) * 4;
        rSum += data[idx];
        gSum += data[idx + 1];
        bSum += data[idx + 2];
        count++;
      }
    }

    const r = Math.round(rSum / count);
    const g = Math.round(gSum / count);
    const b = Math.round(bSum / count);
    state.sampledRgb = { r, g, b };

    updateSamplePinPosition();
    updatePigmentAnalysis();

    if (switchToPigmentTab) {
      setActiveTab("pigments");
    }
  }

  function updateSamplePinPosition() {
    el.samplePin.style.left = `${state.sampleNormX * 100}%`;
    el.samplePin.style.top = `${state.sampleNormY * 100}%`;
    el.samplePin.style.backgroundColor = Pigments.rgbToHex(
      state.sampledRgb.r,
      state.sampledRgb.g,
      state.sampledRgb.b
    );
    el.samplePin.classList.add("is-visible");
  }

  function updatePigmentAnalysis() {
    const { r, g, b } = state.sampledRgb;
    const recipe = Pigments.solvePaintRecipe(r, g, b, state.medium);
    state.activeRecipe = recipe;

    const munsell = Pigments.getMunsellValue(r, g, b);
    const temp = Pigments.getColorTemperature(r, g, b);

    el.swatchTargetBar.style.backgroundColor = recipe.targetHex;
    el.swatchTargetHex.textContent = recipe.targetHex;
    el.swatchMixedBar.style.backgroundColor = recipe.mixedHex;
    el.swatchMixedHex.textContent = recipe.mixedHex;

    el.metricMunsell.textContent = `V ${munsell}`;
    el.metricTemp.textContent = temp.label;
    el.metricMatch.textContent = `${recipe.accuracy}%`;

    // Render recipe bars
    el.recipeList.innerHTML = "";
    recipe.ingredients.forEach(({ pigment, percent }) => {
      const row = document.createElement("div");
      row.className = "recipe-item";
      row.innerHTML = `
        <div class="recipe-item-top">
          <span class="pigment-name-wrap">
            <span class="pigment-dot" style="background:${pigment.hex}"></span>
            <span>${pigment.name}</span>
            <span class="pigment-code">${pigment.code}</span>
          </span>
          <span class="mono-value">${percent}%</span>
        </div>
        <div class="recipe-bar-track">
          <div class="recipe-bar-fill" style="width:${percent}%; background:${pigment.hex}"></div>
        </div>
      `;
      el.recipeList.appendChild(row);
    });

    // Render contextual studio supply affiliate links
    renderSupplyRecommendations(recipe.ingredients);
  }

  function renderSupplyRecommendations(ingredients) {
    if (CFG.affiliates && CFG.affiliates.enabled === false) return;
    el.supplyList.innerHTML = "";

    ingredients.forEach(({ pigment }) => {
      const links = Pigments.buildSupplyLinks(pigment, state.medium);
      const row = document.createElement("div");
      row.className = "supply-row";
      row.innerHTML = `
        <span class="pigment-name-wrap">
          <span class="pigment-dot" style="background:${pigment.hex}"></span>
          <span>${pigment.name}</span>
        </span>
        <span class="supply-links">
          <a class="supply-link" href="${links.blickUrl}" target="_blank" rel="noopener noreferrer sponsored">Blick</a>
          <a class="supply-link" href="${links.amazonUrl}" target="_blank" rel="noopener noreferrer sponsored">Amazon</a>
        </span>
      `;
      el.supplyList.appendChild(row);
    });
  }

  function renderDominantPalette() {
    el.dominantPalette.innerHTML = "";
    state.dominantPalette.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-chip";
      btn.style.backgroundColor = c.hex;
      btn.title = `Mix ${c.hex}`;
      btn.addEventListener("click", () => {
        state.sampledRgb = { r: c.r, g: c.g, b: c.b };
        updatePigmentAnalysis();
        showToast(`Calculated paint recipe for ${c.hex}`);
      });
      el.dominantPalette.appendChild(btn);
    });
  }

  function renderSavedSwatches() {
    el.savedSwatches.innerHTML = "";
    if (!state.savedSwatches.length) {
      el.savedSwatches.innerHTML = `<span style="font-size:12px;color:var(--ink-muted)">Click the canvas & save swatches to include them on your study sheet.</span>`;
      return;
    }

    state.savedSwatches.forEach((sw, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "saved-chip";
      btn.innerHTML = `<span class="saved-chip-dot" style="background:${sw.hex}"></span>${sw.hex} ×`;
      btn.title = "Click to load; double-click to remove";
      btn.addEventListener("click", () => {
        state.sampledRgb = { r: sw.r, g: sw.g, b: sw.b };
        updatePigmentAnalysis();
      });
      btn.addEventListener("dblclick", () => {
        state.savedSwatches.splice(idx, 1);
        renderSavedSwatches();
      });
      el.savedSwatches.appendChild(btn);
    });
  }

  // ---------------------------------------------------------------------------
  // Study Sheet PNG Exporter
  // ---------------------------------------------------------------------------
  function exportStudySheet() {
    if (!state.originalPixels) return;

    const scale = state.isPro ? 1.5 : 1.0; // 1600px Free, 2400px Pro print resolution
    const sheetW = Math.round(1600 * scale);
    const sheetH = Math.round(1120 * scale);
    const sheet = document.createElement("canvas");
    sheet.width = sheetW;
    sheet.height = sheetH;
    const sctx = sheet.getContext("2d");

    // Archival paper background
    sctx.fillStyle = "#F6F3EC";
    sctx.fillRect(0, 0, sheetW, sheetH);

    const pad = Math.round(48 * scale);

    // Header
    sctx.fillStyle = "#1C1A17";
    sctx.font = `600 ${Math.round(30 * scale)}px Georgia, serif`;
    sctx.fillText("art.prof — Studio Reference Study Sheet", pad, pad + Math.round(24 * scale));

    sctx.fillStyle = "#6E675C";
    sctx.font = `500 ${Math.round(15 * scale)}px sans-serif`;
    const statsLine = `Darks ${state.tonalStats.darkPct}%  ·  Midtones ${state.tonalStats.midPct}%  ·  Lights ${state.tonalStats.lightPct}%  ·  ${state.valueSteps}-Step Value & ${state.notanTones}-Tone Notan`;
    sctx.fillText(statsLine, pad, pad + Math.round(52 * scale));

    // Hairline rule
    sctx.strokeStyle = "rgba(28,26,23,0.14)";
    sctx.lineWidth = Math.max(1, scale);
    sctx.beginPath();
    sctx.moveTo(pad, pad + Math.round(68 * scale));
    sctx.lineTo(sheetW - pad, pad + Math.round(68 * scale));
    sctx.stroke();

    // 3 Panels: Original, Value Map, Notan
    const panelY = pad + Math.round(92 * scale);
    const gap = Math.round(24 * scale);
    const panelW = Math.floor((sheetW - pad * 2 - gap * 2) / 3);
    const panelH = Math.round(panelW * (state.height / state.width));
    const clampedH = Math.min(panelH, Math.round(520 * scale));
    const drawW = Math.round(clampedH * (state.width / state.height));

    const working = getWorkingPixels();
    const panels = [
      { title: "1. Reference & Grid", data: state.originalPixels, withGrid: true },
      { title: `2. ${state.valueSteps}-Step Value Study`, data: computeProcessedImageData("value", working), withGrid: false },
      { title: `3. ${state.notanTones}-Tone Notan Massing`, data: computeProcessedImageData("notan", working), withGrid: false },
    ];

    panels.forEach((p, idx) => {
      const colX = pad + idx * (panelW + gap);
      const offsetX = colX + Math.floor((panelW - drawW) / 2);

      const tmp = document.createElement("canvas");
      tmp.width = state.width;
      tmp.height = state.height;
      const tctx = tmp.getContext("2d");
      tctx.putImageData(p.data, 0, 0);
      if (p.withGrid) {
        drawGridOverlay(tctx, state.width, state.height);
      }

      sctx.drawImage(tmp, offsetX, panelY, drawW, clampedH);
      sctx.strokeStyle = "rgba(28,26,23,0.18)";
      sctx.strokeRect(offsetX, panelY, drawW, clampedH);

      sctx.fillStyle = "#3E3932";
      sctx.font = `600 ${Math.round(14 * scale)}px sans-serif`;
      sctx.fillText(p.title, offsetX, panelY + clampedH + Math.round(24 * scale));
    });

    // Bottom Strip: Dominant Palette + Active Pigment Recipe
    const bottomY = panelY + clampedH + Math.round(66 * scale);
    sctx.fillStyle = "#1C1A17";
    sctx.font = `600 ${Math.round(16 * scale)}px Georgia, serif`;
    sctx.fillText("Dominant Study Palette", pad, bottomY);

    const swatchSize = Math.round(62 * scale);
    const swatchGap = Math.round(16 * scale);
    state.dominantPalette.forEach((c, idx) => {
      const sx = pad + idx * (swatchSize + swatchGap);
      const sy = bottomY + Math.round(16 * scale);
      sctx.fillStyle = c.hex;
      sctx.fillRect(sx, sy, swatchSize, swatchSize);
      sctx.strokeStyle = "rgba(28,26,23,0.25)";
      sctx.strokeRect(sx, sy, swatchSize, swatchSize);
      sctx.fillStyle = "#5B544B";
      sctx.font = `500 ${Math.round(12 * scale)}px monospace`;
      sctx.fillText(c.hex, sx, sy + swatchSize + Math.round(18 * scale));
    });

    // Active Pigment Recipe summary on bottom right
    if (state.activeRecipe) {
      const rx = Math.round(sheetW * 0.5);
      sctx.fillStyle = "#1C1A17";
      sctx.font = `600 ${Math.round(16 * scale)}px Georgia, serif`;
      sctx.fillText(
        `Sampled ${state.medium === "watercolor" ? "Watercolor" : "Oil/Acrylic"} Recipe (${state.activeRecipe.targetHex})`,
        rx,
        bottomY
      );

      let ry = bottomY + Math.round(34 * scale);
      state.activeRecipe.ingredients.forEach(({ pigment, percent }) => {
        sctx.fillStyle = pigment.hex;
        sctx.beginPath();
        sctx.arc(rx + Math.round(8 * scale), ry - Math.round(4 * scale), Math.round(7 * scale), 0, Math.PI * 2);
        sctx.fill();
        sctx.strokeStyle = "rgba(0,0,0,0.25)";
        sctx.stroke();

        sctx.fillStyle = "#2E2A25";
        sctx.font = `500 ${Math.round(14 * scale)}px sans-serif`;
        sctx.fillText(
          `${percent}%  ${pigment.name} (${pigment.code})`,
          rx + Math.round(24 * scale),
          ry
        );
        ry += Math.round(28 * scale);
      });
    }

    // Subtle footer watermark (drives organic sharing back to art.prof)
    sctx.fillStyle = "#8C8478";
    sctx.font = `500 ${Math.round(13 * scale)}px monospace`;
    sctx.fillText(
      `Generated free at art.prof · ${sheetW}×${sheetH}px`,
      pad,
      sheetH - Math.round(26 * scale)
    );

    const link = document.createElement("a");
    link.download = `art-prof-study-sheet${state.isPro ? "-print" : ""}.png`;
    link.href = sheet.toDataURL("image/png");
    link.click();

    showToast(
      state.isPro
        ? "Exported high-resolution 2400px Atelier Pro study sheet"
        : "Exported 1600px PNG study sheet"
    );
  }

  // ---------------------------------------------------------------------------
  // Study Timer & Multi-Reference Queue
  // ---------------------------------------------------------------------------
  function renderTimerUI() {
    const formatted = formatTime(state.timerRemaining);
    el.timerClock.textContent = formatted;
    el.timerHudText.textContent = `${formatted}${
      state.images.length > 1
        ? ` · ${state.activeImageIndex + 1}/${state.images.length}`
        : ""
    }`;

    el.timerStartBtn.textContent = state.timerRunning ? "Pause" : "Start Study";
    el.timerHud.classList.toggle("is-visible", state.timerRunning);
    el.studiesCount.textContent = `${state.studiesCompleted} completed`;
  }

  function startPauseTimer() {
    if (state.timerRunning) {
      clearInterval(state.timerIntervalId);
      state.timerRunning = false;
      renderTimerUI();
      return;
    }

    if (state.timerRemaining <= 0) {
      state.timerRemaining = state.timerDuration;
    }

    state.timerRunning = true;
    renderTimerUI();
    state.timerIntervalId = setInterval(() => {
      state.timerRemaining--;
      if (state.timerRemaining <= 0) {
        onTimerIntervalComplete();
      }
      renderTimerUI();
    }, 1000);
  }

  function onTimerIntervalComplete() {
    playStudioChime();
    state.studiesCompleted++;
    localStorage.setItem("artprof_studies", String(state.studiesCompleted));

    if (state.timerAutoFlip) {
      state.flipH = !state.flipH;
      el.flipHBtn.classList.toggle("is-active", state.flipH);
      rebuildSourceBuffer();
    }

    if (state.images.length > 1) {
      const nextIdx = (state.activeImageIndex + 1) % state.images.length;
      activateImage(nextIdx);
      state.timerRemaining = state.timerDuration;
      showToast(`Time! Advanced to reference ${nextIdx + 1} of ${state.images.length}`);
    } else {
      clearInterval(state.timerIntervalId);
      state.timerRunning = false;
      state.timerRemaining = state.timerDuration;
      renderCanvas();
      showToast("Study interval complete!");
    }
  }

  function resetTimer() {
    clearInterval(state.timerIntervalId);
    state.timerRunning = false;
    state.timerRemaining = state.timerDuration;
    renderTimerUI();
  }

  function renderQueue() {
    el.queueStrip.innerHTML = "";
    el.queueCount.textContent = `${state.images.length} image${state.images.length === 1 ? "" : "s"}`;

    state.images.forEach((item, idx) => {
      const thumb = document.createElement("img");
      thumb.src = item.src;
      thumb.alt = item.label;
      thumb.className = `queue-thumb${idx === state.activeImageIndex ? " is-active" : ""}`;
      thumb.addEventListener("click", () => activateImage(idx));
      el.queueStrip.appendChild(thumb);
    });
  }

  // ---------------------------------------------------------------------------
  // Tab & Mode Switching
  // ---------------------------------------------------------------------------
  function setActiveTab(tabName) {
    el.tabButtons.forEach((btn) =>
      btn.classList.toggle("is-active", btn.dataset.tab === tabName)
    );
    el.tabPanes.forEach((pane) =>
      pane.classList.toggle("is-active", pane.dataset.pane === tabName)
    );
  }

  function setMode(mode) {
    state.mode = mode;
    el.modeButtons.forEach((btn) =>
      btn.classList.toggle("is-active", btn.dataset.mode === mode)
    );
    el.valueControls.style.display = mode === "value" ? "flex" : "none";
    el.notanControls.style.display = mode === "notan" ? "flex" : "none";
    el.edgeControls.style.display = mode === "edges" ? "flex" : "none";

    // Enable split compare button only when an analysis view is active
    el.splitBtn.disabled = mode === "original";
    if (mode === "original" && state.splitCompare) {
      state.splitCompare = false;
      el.splitBtn.classList.remove("is-active");
    }
    renderCanvas();
  }

  // ---------------------------------------------------------------------------
  // Event Wiring
  // ---------------------------------------------------------------------------
  function bindEvents() {
    // Theme toggle
    el.themeBtn.addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    // File upload & sample reload
    el.uploadBtn.addEventListener("click", () => el.fileInput.click());
    el.fileInput.addEventListener("change", (e) => {
      if (e.target.files.length) handleFileList(e.target.files);
      e.target.value = "";
    });

    el.sampleResetBtn.addEventListener("click", () => {
      loadSampleStillLife();
      showToast("Loaded sample chiaroscuro still-life study");
    });

    // Drag & Drop anywhere on canvas frame
    ["dragenter", "dragover"].forEach((evt) => {
      el.canvasFrame.addEventListener(evt, (e) => {
        e.preventDefault();
        el.canvasFrame.classList.add("is-dragover");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      el.canvasFrame.addEventListener(evt, (e) => {
        e.preventDefault();
        el.canvasFrame.classList.remove("is-dragover");
      });
    });
    el.canvasFrame.addEventListener("drop", (e) => {
      if (e.dataTransfer && e.dataTransfer.files.length) {
        handleFileList(e.dataTransfer.files);
      }
    });

    // Clipboard Paste (Ctrl+V / Cmd+V)
    window.addEventListener("paste", (e) => {
      const items = (e.clipboardData && e.clipboardData.items) || [];
      const imageFiles = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const f = items[i].getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length) handleFileList(imageFiles);
    });

    // Mode buttons
    el.modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    // Transforms
    el.flipHBtn.addEventListener("click", () => {
      state.flipH = !state.flipH;
      el.flipHBtn.classList.toggle("is-active", state.flipH);
      rebuildSourceBuffer();
      renderCanvas();
    });

    el.flipVBtn.addEventListener("click", () => {
      state.flipV = !state.flipV;
      el.flipVBtn.classList.toggle("is-active", state.flipV);
      rebuildSourceBuffer();
      renderCanvas();
    });

    el.splitBtn.addEventListener("click", () => {
      if (state.mode === "original") {
        setMode("value");
      }
      state.splitCompare = !state.splitCompare;
      el.splitBtn.classList.toggle("is-active", state.splitCompare);
      renderCanvas();
    });

    // Split compare dragging
    let draggingSplit = false;
    const updateSplitFromClientX = (clientX) => {
      const rect = el.canvasInner.getBoundingClientRect();
      state.splitRatio = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
      renderCanvas();
    };

    el.splitHandle.addEventListener("pointerdown", (e) => {
      draggingSplit = true;
      el.splitHandle.setPointerCapture(e.pointerId);
      e.stopPropagation();
    });
    el.splitHandle.addEventListener("pointermove", (e) => {
      if (draggingSplit) updateSplitFromClientX(e.clientX);
    });
    el.splitHandle.addEventListener("pointerup", () => {
      draggingSplit = false;
    });

    // Click canvas to sample color & solve paint recipe
    el.canvas.addEventListener("click", (e) => {
      if (draggingSplit) return;
      const rect = el.canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      sampleColorAt(nx, ny, true);
    });

    // Tabs
    el.tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => setActiveTab(btn.dataset.tab));
    });

    // Sliders
    el.valueStepsSlider.addEventListener("input", (e) => {
      state.valueSteps = parseInt(e.target.value, 10);
      el.valueStepsReadout.textContent = `${state.valueSteps} values`;
      renderCanvas();
    });

    el.notanToneBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.notanTones = parseInt(btn.dataset.notanTones, 10);
        el.notanToneBtns.forEach((b) =>
          b.classList.toggle("is-active", b === btn)
        );
        renderCanvas();
      });
    });

    el.notanThreshSlider.addEventListener("input", (e) => {
      state.notanThreshold = parseInt(e.target.value, 10);
      el.notanThreshReadout.textContent = `${Math.round((state.notanThreshold / 255) * 100)}%`;
      renderCanvas();
    });

    el.edgeStrengthSlider.addEventListener("input", (e) => {
      state.edgeStrength = parseInt(e.target.value, 10);
      el.edgeStrengthReadout.textContent = `${state.edgeStrength}%`;
      renderCanvas();
    });

    el.squintSlider.addEventListener("input", (e) => {
      state.squintBlur = parseFloat(e.target.value);
      el.squintReadout.textContent =
        state.squintBlur === 0 ? "Off" : `${state.squintBlur}px`;
      renderCanvas();
    });

    // Grid overlays
    el.gridButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.grid = btn.dataset.grid;
        el.gridButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
        renderCanvas();
      });
    });

    el.gridColorButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.gridColor = btn.dataset.gridColor;
        el.gridColorButtons.forEach((b) =>
          b.classList.toggle("is-active", b === btn)
        );
        renderCanvas();
      });
    });

    el.gridOpacitySlider.addEventListener("input", (e) => {
      state.gridOpacity = parseFloat(e.target.value);
      el.gridOpacityReadout.textContent = `${Math.round(state.gridOpacity * 100)}%`;
      renderCanvas();
    });

    // Medium toggle (Oil/Acrylic vs Watercolor)
    el.mediumButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.medium = btn.dataset.medium;
        el.mediumButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
        updatePigmentAnalysis();
      });
    });

    // Save swatch
    el.saveSwatchBtn.addEventListener("click", () => {
      const hex = Pigments.rgbToHex(
        state.sampledRgb.r,
        state.sampledRgb.g,
        state.sampledRgb.b
      );
      if (state.savedSwatches.some((s) => s.hex === hex)) {
        showToast("Swatch already saved");
        return;
      }
      if (state.savedSwatches.length >= 8) {
        state.savedSwatches.shift();
      }
      state.savedSwatches.push({
        r: state.sampledRgb.r,
        g: state.sampledRgb.g,
        b: state.sampledRgb.b,
        hex,
      });
      renderSavedSwatches();
      showToast(`Saved ${hex} to study palette`);
    });

    // Export Study Sheet
    el.exportBtn.addEventListener("click", exportStudySheet);

    // Timer controls
    el.timerPresetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.timerDuration = parseInt(btn.dataset.duration, 10);
        state.timerRemaining = state.timerDuration;
        el.timerPresetBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        el.timerSub.textContent = `Interval set to ${btn.textContent}`;
        renderTimerUI();
      });
    });

    el.timerStartBtn.addEventListener("click", startPauseTimer);
    el.timerResetBtn.addEventListener("click", resetTimer);
    el.timerNextBtn.addEventListener("click", () => {
      if (state.images.length <= 1) {
        showToast("Drop multiple photos onto the canvas to cycle references.");
        return;
      }
      const next = (state.activeImageIndex + 1) % state.images.length;
      activateImage(next);
      state.timerRemaining = state.timerDuration;
      renderTimerUI();
    });

    el.timerSoundCheck.addEventListener("change", (e) => {
      state.timerSound = e.target.checked;
    });
    el.timerAutoFlipCheck.addEventListener("change", (e) => {
      state.timerAutoFlip = e.target.checked;
    });

    // Pro Modal
    el.proBtn.addEventListener("click", () => el.proModal.classList.add("is-open"));
    el.proModalClose.addEventListener("click", () =>
      el.proModal.classList.remove("is-open")
    );
    el.proModal.addEventListener("click", (e) => {
      if (e.target === el.proModal) el.proModal.classList.remove("is-open");
    });

    el.proBuyBtn.addEventListener("click", () => {
      if (CFG.monetization && CFG.monetization.proCheckoutUrl) {
        window.open(CFG.monetization.proCheckoutUrl, "_blank", "noopener");
      } else {
        showToast("Configure proCheckoutUrl in config.js to connect Stripe or Lemon Squeezy.");
      }
    });

    el.proPreviewBtn.addEventListener("click", () => {
      state.isPro = !state.isPro;
      localStorage.setItem("artprof_pro", state.isPro ? "1" : "0");
      updateProBadge();
      el.proModal.classList.remove("is-open");
      showToast(
        state.isPro
          ? "Atelier Pro preview unlocked (2400px Print Study Sheets enabled)"
          : "Reverted to Free tier"
      );
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "1") setMode("original");
      else if (k === "2") setMode("grayscale");
      else if (k === "3") setMode("value");
      else if (k === "4") setMode("notan");
      else if (k === "5") setMode("edges");
      else if (k === "h") el.flipHBtn.click();
      else if (k === "v") el.flipVBtn.click();
      else if (k === "s") el.splitBtn.click();
      else if (k === " ") {
        e.preventDefault();
        startPauseTimer();
      }
    });
  }

  function loadSampleStillLife() {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = function () {
      state.images = [
        {
          img,
          src: "assets/atelier-still-life.jpg",
          label: "Chiaroscuro Still Life (Sample)",
          isSample: true,
        },
      ];
      state.activeImageIndex = 0;
      state.sampleNormX = 0.39;
      state.sampleNormY = 0.45;
      activateImage(0);
    };
    img.src = "assets/atelier-still-life.jpg";
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  applyTheme(state.theme);
  initConfigUI();
  bindEvents();
  setMode("original");
  renderSavedSwatches();
  renderTimerUI();
  loadSampleStillLife();
})();
