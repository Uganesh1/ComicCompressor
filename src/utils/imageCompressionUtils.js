import JSZip from "jszip";
import { saveAs } from "file-saver";

export const KB = 1024;
export const MB = 1024 * 1024;
export const MAX_FILES = 100;
export const MAX_FILE_BYTES = 80 * MB;
export const ACCEPTED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const ACCEPTED_EXT = /\.(jpe?g|png|webp)$/i;

export const FORMATS = [
  { key: "auto", label: "Auto", desc: "Smart WebP pick — best size/quality", icon: "wand" },
  { key: "original", label: "Original", desc: "Keep each source format", icon: "shield" },
  { key: "webp", label: "WebP", desc: "Smallest modern format", icon: "zap" },
  { key: "jpg", label: "JPG", desc: "Universal photo format", icon: "camera" },
  { key: "png", label: "PNG", desc: "Lossless, keeps transparency", icon: "image" },
];

export const DEFAULT_SETTINGS = {
  mode: "auto",
  value: "2",
  unit: "MB",
  quality: 0.75,
  format: "auto",
  smartResize: true,
};

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function uid() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes < KB) return `${Math.round(bytes)} B`;
  if (bytes < MB) return `${(bytes / KB).toFixed(bytes < 100 * KB ? 1 : 0)} KB`;
  if (bytes < 1024 * MB) return `${(bytes / MB).toFixed(2)} MB`;
  return `${(bytes / (1024 * MB)).toFixed(2)} GB`;
}

export function formatPct(value, digits = 1) {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

export function savedPct(original, compressed) {
  if (!original) return 0;
  return (1 - compressed / original) * 100;
}

export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${Math.round(s % 60)}s`;
}

export function parseTarget(valueStr, unit) {
  const num = parseFloat(String(valueStr).replace(",", "."));
  if (String(valueStr).trim() === "" || !Number.isFinite(num)) return { bytes: 0, error: "Enter a target size." };
  if (num <= 0) return { bytes: 0, error: "Target must be greater than zero." };
  if (num > 2048) return { bytes: 0, error: "Keep the target under 2 GB." };
  const bytes = Math.round(num * (unit === "MB" ? MB : KB));
  if (bytes < KB) return { bytes: 0, error: "Smallest supported target is 1 KB." };
  return { bytes, error: null };
}

export function isSupportedFile(file) {
  if (!file) return false;
  if (ACCEPTED_TYPES.includes(file.type)) return true;
  return ACCEPTED_EXT.test(file.name) && (!file.type || file.type.startsWith("image/"));
}

export function fileKey(file) {
  return `${file.name}|${file.size}|${file.lastModified}`;
}

export function normalizeType(type) {
  return type === "image/jpg" ? "image/jpeg" : type || "image/jpeg";
}

export function extensionFor(type) {
  if (type === "image/png") return ".png";
  if (type === "image/webp") return ".webp";
  return ".jpg";
}

export function outNameFor(item, type) {
  if (item.result && (item.result.keptOriginal || item.result.fallback)) return item.name;
  const base = item.name.replace(/\.[^.]+$/, "") || "image";
  return base + extensionFor(type);
}

function uniqueName(desired, used) {
  let name = desired;
  const dot = desired.lastIndexOf(".");
  const base = dot > 0 ? desired.slice(0, dot) : desired;
  const ext = dot > 0 ? desired.slice(dot) : "";
  let i = 2;
  while (used.has(name.toLowerCase())) {
    name = `${base} (${i})${ext}`;
    i += 1;
  }
  used.add(name.toLowerCase());
  return name;
}

export function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas encoding failed"))),
      type,
      quality
    );
  });
}

let webpSupportPromise = null;
export function detectWebPSupport() {
  if (!webpSupportPromise) {
    webpSupportPromise = (async () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 2;
        canvas.height = 2;
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.8));
        return !!blob && blob.type === "image/webp";
      } catch {
        return false;
      }
    })();
  }
  return webpSupportPromise;
}

export async function loadDrawable(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      /* fall through to <img> decode */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image could not be decoded"));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function readImageMeta(file) {
  const drawable = await loadDrawable(file);
  try {
    const { width, height } = drawable;
    if (!width || !height) throw new Error("Image has no pixels");
    const scale = Math.min(1, 220 / Math.max(width, height));
    const tw = Math.max(1, Math.round(width * scale));
    const th = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(drawable.source, 0, 0, tw, th);
    const data = ctx.getImageData(0, 0, tw, th).data;

    let hasAlpha = false;
    const isJpeg = file.type === "image/jpeg" || file.type === "image/jpg";
    if (!isJpeg) {
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 250) { hasAlpha = true; break; }
      }
    }

    let gradSum = 0;
    let gradCount = 0;
    const lum = (idx) => (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
    for (let y = 1; y < th; y += 2) {
      for (let x = 1; x < tw; x += 2) {
        const i = (y * tw + x) * 4;
        gradSum += Math.abs(lum(i) - lum(i - 4)) + Math.abs(lum(i) - lum(i - tw * 4));
        gradCount += 1;
      }
    }
    const detail = clamp(gradCount ? gradSum / gradCount / 32 : 0.3, 0, 1);
    const thumbBlob = await canvasToBlob(canvas, hasAlpha ? "image/png" : "image/jpeg", 0.82);
    return { width, height, hasAlpha, detail, thumbBlob };
  } finally {
    drawable.release();
  }
}

export async function runPool(list, worker, lanes = 4, signal = null) {
  let index = 0;
  const runners = Array.from({ length: Math.max(1, Math.min(lanes, list.length)) }, async () => {
    while (index < list.length) {
      const current = index;
      index += 1;
      if (signal && signal.aborted) return;
      await worker(list[current], current);
    }
  });
  const settled = await Promise.allSettled(runners);
  if (signal && signal.aborted) {
    const err = new Error("Cancelled");
    err.name = "AbortError";
    throw err;
  }
  const rejected = settled.find((s) => s.status === "rejected");
  if (rejected) throw rejected.reason;
}

/* ------------------------------ report + summary ------------------------------ */

function fileFlags(item) {
  const r = item.result;
  if (!r) return "";
  if (r.fallback) return " [FAILED — original kept]";
  if (item.locked) return " [PROTECTED — original kept]";
  if (r.keptOriginal) return " [original kept]";
  if (r.flattened) return " [alpha → white]";
  return "";
}

function buildReport(entries, meta) {
  const lines = [
    "CosmicCompress — COMPRESSION REPORT",
    "================================",
    `Generated:      ${new Date(meta.at).toISOString()}`,
    `Engine:         single pass · 2 parallel lanes · budgets decided before encoding`,
    `Mode:           ${meta.mode === "target" ? "Manual target" : "Auto (smart quality)"}`,
    `Quality:        ${Math.round(meta.quality * 100)}%${meta.mode === "target" ? " (minimum floor)" : ""}`,
    `Format policy:  ${meta.format}`,
    meta.targetBytes ? `Target:         ${formatBytes(meta.targetBytes)} (${meta.targetBytes.toLocaleString()} bytes)` : "Target:         none (auto)",
    `Original total: ${formatBytes(meta.totalOriginal)} (${meta.totalOriginal.toLocaleString()} bytes)`,
    `Output total:   ${formatBytes(meta.totalBytes)} (${meta.totalBytes.toLocaleString()} bytes) — VERIFIED`,
    meta.targetBytes ? `Target met:     ${meta.achieved ? "YES" : "NO — single-pass estimate landed above target"}` : "",
    `Space saved:    ${formatBytes(Math.max(0, meta.totalOriginal - meta.totalBytes))} (${formatPct(Math.max(0, savedPct(meta.totalOriginal, meta.totalBytes)))})`,
    `Duration:       ${formatDuration(meta.durationMs)}`,
    "",
    "FILES",
    "-----",
  ];
  for (const { name, item } of entries) {
    const r = item.result;
    const p = item.plan;
    lines.push(
      `${name.padEnd(36)} ${formatBytes(item.size).padStart(10)} -> ${formatBytes(r.size).padStart(10)}  ` +
        `(-${formatPct(Math.max(0, savedPct(item.size, r.size)))})  q${Math.round(r.quality * 100)}%  ` +
        `${r.width}×${r.height}  ${r.type}` +
        (p && p.budget ? `  planned≤${formatBytes(p.budget)}` : "") + fileFlags(item)
    );
  }
  if (meta.warnings && meta.warnings.length) {
    lines.push("", "WARNINGS", "--------");
    for (const w of meta.warnings) lines.push(`- ${w.message}`);
  }
  lines.push("", "Note: the target applies to the sum of the image files, not the ZIP archive.");
  return lines.filter(Boolean).join("\n");
}

export function buildSummaryText(items, meta) {
  const done = items.filter((it) => it.result);
  const lines = [
    "CosmicCompress — batch summary",
    `Date: ${new Date(meta.at).toLocaleString()}`,
    `Mode: ${meta.mode === "target" ? `target ${formatBytes(meta.targetBytes)}` : "auto"} · format ${meta.format} · quality ${Math.round(meta.quality * 100)}%`,
    `Original: ${formatBytes(meta.totalOriginal)} → Output: ${formatBytes(meta.totalBytes)} (−${formatPct(Math.max(0, savedPct(meta.totalOriginal, meta.totalBytes)))})`,
    meta.targetBytes ? `Target met: ${meta.achieved ? "yes (verified)" : "no — landed above target"}` : "",
    `Files: ${done.length}/${items.length} · kept ${meta.keptCount} · failed ${meta.fallbackCount} · ${formatDuration(meta.durationMs)}`,
    "",
    ...done.map((it) => `${it.name}: ${formatBytes(it.size)} → ${formatBytes(it.result.size)} (−${formatPct(Math.max(0, savedPct(it.size, it.result.size)))})${fileFlags(it)}`),
  ];
  return lines.filter(Boolean).join("\n");
}

export async function buildZip(itemsWithResults, meta, onPercent) {
  const zip = new JSZip();
  const used = new Set(["compression-report.txt"]);
  const entries = [];
  let imageBytes = 0;
  for (const item of itemsWithResults) {
    if (!item.result) continue;
    const type = item.result.keptOriginal || item.result.fallback ? normalizeType(item.file.type) : item.result.type;
    const name = uniqueName(outNameFor(item, type), used);
    zip.file(name, item.result.blob);
    entries.push({ name, item });
    imageBytes += item.result.size;
  }
  if (entries.length === 0) throw new Error("No compressed images to package");
  zip.file("compression-report.txt", buildReport(entries, meta));
  const blob = await zip.generateAsync(
    { type: "blob", compression: "STORE", streamFiles: true },
    (metadata) => onPercent && onPercent(metadata.percent)
  );
  return { blob, count: entries.length, imageBytes };
}

export function downloadBlob(blob, name) {
  saveAs(blob, name);
}

export function zipFileName(meta) {
  const d = new Date(meta.at);
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const label = meta.targetBytes ? formatBytes(meta.targetBytes).replace(/\s+/g, "") : "auto";
  return `CosmicCompress-${label}-${stamp}.zip`;
}

/* ------------------------------- sample set ------------------------------- */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAMPLE_SCENES = [
  { name: "dune-ridge.jpg", w: 1920, h: 1280, sky: ["#fde68a", "#fb923c", "#c2410c"], ridges: ["#7c2d12", "#9a3412", "#ea580c"], seed: 11 },
  { name: "tidal-flats.jpg", w: 1600, h: 1067, sky: ["#cffafe", "#67e8f9", "#0e7490"], ridges: ["#164e63", "#155e75", "#0891b2"], seed: 23 },
  { name: "violet-dusk.jpg", w: 1920, h: 1280, sky: ["#ede9fe", "#a78bfa", "#4c1d95"], ridges: ["#2e1065", "#4c1d95", "#7c3aed"], seed: 37 },
  { name: "ember-canyon.jpg", w: 1440, h: 960, sky: ["#fecaca", "#f87171", "#7f1d1d"], ridges: ["#450a0a", "#7f1d1d", "#b91c1c"], seed: 51 },
  { name: "pine-hollow.jpg", w: 1600, h: 1000, sky: ["#d9f99d", "#4ade80", "#14532d"], ridges: ["#052e16", "#14532d", "#166534"], seed: 77 },
];

async function renderScene(scene) {
  const rand = mulberry32(scene.seed);
  const { w, h } = scene;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, scene.sky[0]);
  sky.addColorStop(0.55, scene.sky[1]);
  sky.addColorStop(1, scene.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const sunX = w * (0.6 + rand() * 0.2);
  const sunY = h * (0.22 + rand() * 0.12);
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, w * 0.18);
  glow.addColorStop(0, "rgba(255,255,255,0.95)");
  glow.addColorStop(0.25, "rgba(255,250,235,0.55)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  for (let layer = 0; layer < 3; layer += 1) {
    const baseY = h * (0.48 + layer * 0.16);
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, baseY);
    const steps = 26;
    for (let s = 0; s <= steps; s += 1) {
      ctx.lineTo((w / steps) * s, baseY - rand() * h * 0.11 + Math.sin(s * 1.7 + layer) * h * 0.02);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = scene.ridges[layer];
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i < 40; i += 1) {
    ctx.fillRect(rand() * w * 0.7, h * (0.82 + rand() * 0.16), w * (0.1 + rand() * 0.25), 1 + rand() * 2);
  }
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * 34;
    data[i] = clamp(data[i] + n, 0, 255);
    data[i + 1] = clamp(data[i + 1] + n, 0, 255);
    data[i + 2] = clamp(data[i + 2] + n, 0, 255);
  }
  ctx.putImageData(imageData, 0, 0);
  ctx.font = `600 ${Math.round(w * 0.021)}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(`${scene.name.replace(/\.[^.]+$/, "").replace(/-/g, " ").toUpperCase()} · SAMPLE`, w * 0.035, h * 0.955);
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  return new File([blob], scene.name, { type: "image/jpeg", lastModified: Date.now() });
}

async function renderLogo() {
  const size = 900;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const cx = size / 2;
  const cy = size / 2 - 40;
  const grad = ctx.createLinearGradient(cx - 300, cy - 300, cx + 300, cy + 300);
  grad.addColorStop(0, "#14a3c2");
  grad.addColorStop(0.5, "#2563eb");
  grad.addColorStop(1, "#d926a9");
  ctx.beginPath(); ctx.arc(cx, cy, 300, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, 218, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.strokeStyle = grad;
  ctx.lineWidth = 26;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(cx - 110, cy - 92); ctx.lineTo(cx, cy - 12); ctx.lineTo(cx + 110, cy - 92); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 110, cy + 108); ctx.lineTo(cx, cy + 28); ctx.lineTo(cx + 110, cy + 108); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 110, cy + 8); ctx.lineTo(cx + 110, cy + 8); ctx.stroke();
  ctx.font = '700 64px "Space Grotesk", sans-serif';
  ctx.textAlign = "center";
  ctx.fillStyle = "#1c1917";
  ctx.fillText("CosmicCompress", cx, size - 96);
  ctx.font = '500 30px "Inter", sans-serif';
  ctx.fillStyle = "#57534e";
  ctx.fillText("transparent sample · PNG", cx, size - 48);
  const blob = await canvasToBlob(canvas, "image/png");
  return new File([blob], "logo-badge.png", { type: "image/png", lastModified: Date.now() });
}

export async function generateSampleImages() {
  const files = [];
  for (const scene of SAMPLE_SCENES) files.push(await renderScene(scene));
  files.push(await renderLogo());
  return files;
}