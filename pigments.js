/**
 * art.prof — Subtractive Kubelka-Munk Pigment Mixing Engine
 * ---------------------------------------------------------
 * Converts sRGB colors into linear reflectance & Kubelka-Munk (K/S)
 * absorption/scattering ratios so blue + yellow naturally yields olive/green
 * rather than RGB gray. Searches 1-, 2-, and 3-pigment mixtures in CIELAB
 * space to output practical studio paint recipes.
 */
(function (global) {
  "use strict";

  // Classic 12-tube Atelier Palette with real Pigment Index codes
  const STUDIO_PIGMENTS = [
    {
      id: "titanium-white",
      name: "Titanium White",
      code: "PW6",
      hex: "#F6F5F0",
      temp: "Cool-Neutral",
      opacity: "Opaque",
      oilOnly: true,
      blickQuery: "Titanium White oil paint",
      amazonQuery: "Gamblin Titanium White oil paint",
    },
    {
      id: "ivory-black",
      name: "Ivory Black",
      code: "PBk9",
      hex: "#1C1B1A",
      temp: "Cool",
      opacity: "Semi-Opaque",
      blickQuery: "Ivory Black artist paint",
      amazonQuery: "Gamblin Ivory Black oil paint",
    },
    {
      id: "yellow-ochre",
      name: "Yellow Ochre",
      code: "PY43",
      hex: "#C89532",
      temp: "Warm",
      opacity: "Semi-Opaque",
      blickQuery: "Yellow Ochre artist paint",
      amazonQuery: "Winsor Newton Yellow Ochre paint",
    },
    {
      id: "cadmium-yellow-light",
      name: "Cadmium Yellow Light",
      code: "PY35",
      hex: "#F2CF2E",
      temp: "Warm",
      opacity: "Opaque",
      blickQuery: "Cadmium Yellow Light artist paint",
      amazonQuery: "Cadmium Yellow Light artist paint",
    },
    {
      id: "cadmium-red-light",
      name: "Cadmium Red Light",
      code: "PR108",
      hex: "#D43824",
      temp: "Warm",
      opacity: "Opaque",
      blickQuery: "Cadmium Red Light artist paint",
      amazonQuery: "Cadmium Red Light artist paint",
    },
    {
      id: "alizarin-crimson",
      name: "Alizarin Crimson",
      code: "PR83",
      hex: "#7E162B",
      temp: "Cool",
      opacity: "Transparent",
      blickQuery: "Alizarin Crimson artist paint",
      amazonQuery: "Alizarin Crimson Permanent artist paint",
    },
    {
      id: "burnt-sienna",
      name: "Burnt Sienna",
      code: "PBr7",
      hex: "#8A3E24",
      temp: "Warm",
      opacity: "Transparent",
      blickQuery: "Burnt Sienna artist paint",
      amazonQuery: "Burnt Sienna artist paint",
    },
    {
      id: "burnt-umber",
      name: "Burnt Umber",
      code: "PBr7",
      hex: "#462E22",
      temp: "Warm-Neutral",
      opacity: "Semi-Transparent",
      blickQuery: "Burnt Umber artist paint",
      amazonQuery: "Burnt Umber artist paint",
    },
    {
      id: "raw-umber",
      name: "Raw Umber",
      code: "PBr7",
      hex: "#584936",
      temp: "Cool-Neutral",
      opacity: "Semi-Transparent",
      blickQuery: "Raw Umber artist paint",
      amazonQuery: "Raw Umber artist paint",
    },
    {
      id: "ultramarine-blue",
      name: "French Ultramarine",
      code: "PB29",
      hex: "#1E368A",
      temp: "Warm Blue",
      opacity: "Transparent",
      blickQuery: "French Ultramarine Blue artist paint",
      amazonQuery: "French Ultramarine Blue artist paint",
    },
    {
      id: "phthalo-blue",
      name: "Phthalo Blue",
      code: "PB15:3",
      hex: "#0D4585",
      temp: "Cool Blue",
      opacity: "Transparent",
      blickQuery: "Phthalo Blue artist paint",
      amazonQuery: "Phthalo Blue artist paint",
    },
    {
      id: "viridian",
      name: "Viridian Green",
      code: "PG18",
      hex: "#1F6B54",
      temp: "Cool Green",
      opacity: "Transparent",
      blickQuery: "Viridian artist paint",
      amazonQuery: "Viridian Green artist paint",
    },
  ];

  // Watercolor paper/water virtual diluent
  const WATER_DILUENT = {
    id: "water-paper",
    name: "Water (Paper White)",
    code: "H₂O",
    hex: "#F8F6F0",
    temp: "Neutral",
    opacity: "Transparent",
    isDiluent: true,
    blickQuery: "Arches cold press watercolor paper",
    amazonQuery: "Arches 100% cotton watercolor paper block",
  };

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    const h = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
    return ("#" + h(r) + h(g) + h(b)).toUpperCase();
  }

  function srgbToLinear(c) {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(v) {
    const c = clamp(v, 0, 1);
    const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    return Math.round(clamp(s, 0, 1) * 255);
  }

  // Reflectance <-> Kubelka-Munk K/S
  function reflToKS(r) {
    const rc = clamp(r, 0.008, 0.992);
    return ((1 - rc) * (1 - rc)) / (2 * rc);
  }

  function ksToRefl(ks) {
    const k = Math.max(0, ks);
    return clamp(1 + k - Math.sqrt(k * k + 2 * k), 0.004, 0.996);
  }

  function rgbToKS(r, g, b) {
    return [
      reflToKS(srgbToLinear(r)),
      reflToKS(srgbToLinear(g)),
      reflToKS(srgbToLinear(b)),
    ];
  }

  function ksToRgb(ks) {
    return {
      r: linearToSrgb(ksToRefl(ks[0])),
      g: linearToSrgb(ksToRefl(ks[1])),
      b: linearToSrgb(ksToRefl(ks[2])),
    };
  }

  // RGB -> CIELAB (D65) for perceptual matching
  function rgbToLab(r, g, b) {
    const rl = srgbToLinear(r);
    const gl = srgbToLinear(g);
    const bl = srgbToLinear(b);

    let x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
    let y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
    let z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

    const f = (t) =>
      t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;

    x = f(x);
    y = f(y);
    z = f(z);

    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  function deltaE(lab1, lab2) {
    const dL = lab1[0] - lab2[0];
    const da = lab1[1] - lab2[1];
    const db = lab1[2] - lab2[2];
    return Math.sqrt(dL * dL + da * da + db * db);
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rn:
          h = (gn - bn) / d + (gn < bn ? 6 : 0);
          break;
        case gn:
          h = (bn - rn) / d + 2;
          break;
        case bn:
          h = (rn - gn) / d + 4;
          break;
      }
      h *= 60;
    }

    return {
      h: Math.round(h),
      s: Math.round(s * 100),
      l: Math.round(l * 100),
    };
  }

  // Approximate Munsell Value (1.0 to 10.0) from CIELAB L*
  function getMunsellValue(r, g, b) {
    const lab = rgbToLab(r, g, b);
    const v = clamp(lab[0] / 10, 0.5, 10.0);
    return Number(v.toFixed(1));
  }

  // Artist color temperature readout
  function getColorTemperature(r, g, b) {
    const hsl = rgbToHsl(r, g, b);
    if (hsl.s < 9) {
      return { label: "Neutral", bias: "Achromatic", hue: hsl.h };
    }
    const h = hsl.h;
    if ((h >= 0 && h <= 65) || h >= 325) {
      return { label: "Warm", bias: h >= 325 || h < 18 ? "Red-Warm" : "Gold-Warm", hue: h };
    }
    if (h > 65 && h < 150) {
      return {
        label: h < 105 ? "Warm-Neutral" : "Cool-Neutral",
        bias: "Yellow-Green",
        hue: h,
      };
    }
    if (h >= 150 && h <= 275) {
      return { label: "Cool", bias: h < 205 ? "Cyan-Cool" : "Blue-Cool", hue: h };
    }
    return { label: "Cool-Warm", bias: "Violet", hue: h };
  }

  // Precompute K/S vectors for palette
  function getPaletteForMedium(medium) {
    const list = STUDIO_PIGMENTS.map((p) => {
      if (medium === "watercolor" && p.oilOnly) {
        return WATER_DILUENT;
      }
      return p;
    });

    return list.map((p) => {
      const rgb = hexToRgb(p.hex);
      return Object.assign({}, p, {
        rgb,
        ks: rgbToKS(rgb.r, rgb.g, rgb.b),
        lab: rgbToLab(rgb.r, rgb.g, rgb.b),
      });
    });
  }

  function mixKS(pigments, weights) {
    const out = [0, 0, 0];
    for (let i = 0; i < pigments.length; i++) {
      const w = weights[i];
      const ks = pigments[i].ks;
      out[0] += ks[0] * w;
      out[1] += ks[1] * w;
      out[2] += ks[2] * w;
    }
    return out;
  }

  /**
   * Find the closest practical 1-, 2-, or 3-pigment studio recipe for an RGB color.
   */
  function solvePaintRecipe(r, g, b, medium) {
    const palette = getPaletteForMedium(medium || "oil");
    const targetLab = rgbToLab(r, g, b);

    let best = {
      err: Infinity,
      pigments: [palette[0]],
      weights: [1],
      mixedRgb: palette[0].rgb,
    };

    // 1. Single pigment check
    for (let i = 0; i < palette.length; i++) {
      const err = deltaE(palette[i].lab, targetLab);
      if (err < best.err) {
        best = {
          err,
          pigments: [palette[i]],
          weights: [1],
          mixedRgb: palette[i].rgb,
        };
      }
    }

    // 2. Pair search (coarse + refined)
    const pairCandidates = [];
    for (let i = 0; i < palette.length; i++) {
      for (let j = i + 1; j < palette.length; j++) {
        let localBestErr = Infinity;
        let localBestT = 0.5;
        let localRgb = null;

        for (let step = 1; step <= 19; step++) {
          const t = step / 20;
          const ks = [
            palette[i].ks[0] * t + palette[j].ks[0] * (1 - t),
            palette[i].ks[1] * t + palette[j].ks[1] * (1 - t),
            palette[i].ks[2] * t + palette[j].ks[2] * (1 - t),
          ];
          const rgb = ksToRgb(ks);
          const err = deltaE(rgbToLab(rgb.r, rgb.g, rgb.b), targetLab);
          if (err < localBestErr) {
            localBestErr = err;
            localBestT = t;
            localRgb = rgb;
          }
        }

        pairCandidates.push({
          i,
          j,
          t: localBestT,
          err: localBestErr,
          rgb: localRgb,
        });

        // Small complexity penalty so 1 pigment wins if nearly identical
        if (localBestErr + 0.8 < best.err) {
          best = {
            err: localBestErr,
            pigments: [palette[i], palette[j]],
            weights: [localBestT, 1 - localBestT],
            mixedRgb: localRgb,
          };
        }
      }
    }

    // 3. Triple pigment search built on top 14 pair candidates + any 3rd pigment
    pairCandidates.sort((a, b) => a.err - b.err);
    const topPairs = pairCandidates.slice(0, 14);

    for (let c = 0; c < topPairs.length; c++) {
      const pair = topPairs[c];
      const pi = palette[pair.i];
      const pj = palette[pair.j];

      for (let k = 0; k < palette.length; k++) {
        if (k === pair.i || k === pair.j) continue;
        const pk = palette[k];

        // Simplex grid around pair + 3rd pigment
        for (let w3Step = 1; w3Step <= 9; w3Step++) {
          const w3 = w3Step * 0.08; // 8% to 72%
          const rem = 1 - w3;
          for (let ratioStep = 1; ratioStep <= 9; ratioStep++) {
            const w1 = rem * (ratioStep / 10);
            const w2 = rem - w1;
            const ks = [
              pi.ks[0] * w1 + pj.ks[0] * w2 + pk.ks[0] * w3,
              pi.ks[1] * w1 + pj.ks[1] * w2 + pk.ks[1] * w3,
              pi.ks[2] * w1 + pj.ks[2] * w2 + pk.ks[2] * w3,
            ];
            const rgb = ksToRgb(ks);
            const err = deltaE(rgbToLab(rgb.r, rgb.g, rgb.b), targetLab);
            // Require meaningful improvement over a simpler 2-pigment mix
            if (err + 1.4 < best.err) {
              best = {
                err,
                pigments: [pi, pj, pk],
                weights: [w1, w2, w3],
                mixedRgb: rgb,
              };
            }
          }
        }
      }
    }

    // Fine coordinate refinement on winning pigments
    if (best.pigments.length > 1) {
      let weights = best.weights.slice();
      let stepSize = 0.04;
      for (let iter = 0; iter < 5; iter++) {
        for (let idx = 0; idx < weights.length; idx++) {
          for (const dir of [-1, 1]) {
            const next = weights.slice();
            next[idx] = clamp(next[idx] + dir * stepSize, 0.02, 0.96);
            const sum = next.reduce((a, b) => a + b, 0);
            for (let m = 0; m < next.length; m++) next[m] /= sum;
            const rgb = ksToRgb(mixKS(best.pigments, next));
            const err = deltaE(rgbToLab(rgb.r, rgb.g, rgb.b), targetLab);
            if (err < best.err) {
              best.err = err;
              weights = next;
              best.mixedRgb = rgb;
            }
          }
        }
        stepSize *= 0.5;
      }
      best.weights = weights;
    }

    // Sort recipe ingredients from highest % to lowest % and normalize to sum to 100
    const parts = best.pigments
      .map((p, idx) => ({ pigment: p, weight: best.weights[idx] }))
      .filter((x) => x.weight >= 0.03)
      .sort((a, b) => b.weight - a.weight);

    const totalW = parts.reduce((acc, x) => acc + x.weight, 0);
    let runningPct = 0;
    const ingredients = parts.map((item, idx) => {
      let pct;
      if (idx === parts.length - 1) {
        pct = Math.max(1, 100 - runningPct);
      } else {
        pct = Math.max(1, Math.round((item.weight / totalW) * 100));
        runningPct += pct;
      }
      return {
        pigment: item.pigment,
        percent: pct,
      };
    });

    const accuracy = clamp(Math.round(100 - best.err * 2.1), 58, 99);

    return {
      medium: medium || "oil",
      targetHex: rgbToHex(r, g, b),
      mixedHex: rgbToHex(best.mixedRgb.r, best.mixedRgb.g, best.mixedRgb.b),
      mixedRgb: best.mixedRgb,
      deltaE: Number(best.err.toFixed(1)),
      accuracy,
      ingredients,
    };
  }

  /**
   * Build affiliate URLs using ART_PROF_CONFIG (gracefully degrades to clean direct URLs).
   */
  function buildSupplyLinks(pigment, medium) {
    const cfg = (global.ART_PROF_CONFIG && global.ART_PROF_CONFIG.affiliates) || {};
    const mediumLabel = medium === "watercolor" ? "watercolor" : "oil";
    const queryBase = pigment.isDiluent
      ? pigment.blickQuery
      : `${pigment.name} ${mediumLabel} paint`;

    const blickDest = `https://www.dickblick.com/search/?q=${encodeURIComponent(queryBase)}`;
    const blickUrl = cfg.blickRedirectPrefix
      ? `${cfg.blickRedirectPrefix}${encodeURIComponent(blickDest)}`
      : blickDest;

    const amazonBase = `https://www.amazon.com/s?k=${encodeURIComponent(
      pigment.isDiluent ? pigment.amazonQuery : `${pigment.name} ${mediumLabel} paint`
    )}`;
    const amazonUrl = cfg.amazonTag
      ? `${amazonBase}&tag=${encodeURIComponent(cfg.amazonTag)}`
      : amazonBase;

    return { blickUrl, amazonUrl };
  }

  global.ArtProfPigments = {
    STUDIO_PIGMENTS,
    WATER_DILUENT,
    hexToRgb,
    rgbToHex,
    rgbToHsl,
    rgbToLab,
    getMunsellValue,
    getColorTemperature,
    solvePaintRecipe,
    buildSupplyLinks,
  };
})(window);
