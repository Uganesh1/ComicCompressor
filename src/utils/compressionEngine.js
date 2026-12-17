import imageCompression from "browser-image-compression";
import { clamp, normalizeType, detectWebPSupport, loadDrawable, canvasToBlob } from "./imageCompressionUtils";

/*
 * SINGLE-PASS ENGINE — 2 lanes, one encode per image, budgets decided up front.
 * Protected (locked) images are never encoded.
 */

function workerMain() {
  self.onmessage = async (e) => {
    const { id, file, quality, scale, type, matte } = e.data;
    try {
      const bmp = await createImageBitmap(file);
      const long = Math.max(bmp.width, bmp.height);
      const target = Math.min(long, Math.max(32, Math.round(long * scale)));
      const f = target / long;
      const w = Math.max(1, Math.round(bmp.width * f));
      const h = Math.max(1, Math.round(bmp.height * f));
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext("2d", { alpha: type !== "image/jpeg" });
      if (type === "image/jpeg") {
        ctx.fillStyle = matte || "#ffffff";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, 0, 0, w, h);
      bmp.close();
      const blob = await canvas.convertToBlob({ type, quality });
      self.postMessage({ id, ok: true, blob, width: w, height: h, type: blob.type || type });
    } catch (err) {
      self.postMessage({ id, ok: false, error: String((err && err.message) || err) });
    }
  };
}

function canUseWorkerEncoder() {
  try {
    return (
      typeof Worker !== "undefined" &&
      typeof OffscreenCanvas !== "undefined" &&
      typeof OffscreenCanvas.prototype.convertToBlob === "function" &&
      typeof createImageBitmap === "function"
    );
  } catch {
    return false;
  }
}

async function encodeOnMain(job) {
  const drawable = await loadDrawable(job.file);
  try {
    const long = Math.max(drawable.width, drawable.height);
    const target = Math.min(long, Math.max(32, Math.round(long * job.scale)));
    const f = target / long;
    const w = Math.max(1, Math.round(drawable.width * f));
    const h = Math.max(1, Math.round(drawable.height * f));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { alpha: job.type !== "image/jpeg" });
    if (job.type === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(drawable.source, 0, 0, w, h);
    const blob = await canvasToBlob(canvas, job.type, job.quality);
    return { blob, width: w, height: h, type: blob.type || job.type };
  } finally {
    drawable.release();
  }
}

function createEncoderPool(signal) {
  const supported = canUseWorkerEncoder();
  const workers = [null, null];
  const pending = [null, null];
  let url = null;
  let seq = 0;
  let terminated = false;

  if (supported) {
    url = URL.createObjectURL(new Blob([`(${workerMain.toString()})()`], { type: "text/javascript" }));
  }

  const ensureWorker = (lane) => {
    if (workers[lane]) return workers[lane];
    const w = new Worker(url);
    w.onmessage = (e) => {
      const p = pending[lane];
      if (!p || p.id !== e.data.id) return;
      pending[lane] = null;
      clearTimeout(p.timer);
      p.cleanup();
      if (e.data.ok) p.resolve(e.data);
      else p.reject(new Error(e.data.error));
    };
    w.onerror = () => {
      const p = pending[lane];
      pending[lane] = null;
      if (p) {
        clearTimeout(p.timer);
        p.cleanup();
        p.reject(new Error("Encoder worker crashed"));
      }
      w.terminate();
      workers[lane] = null;
    };
    workers[lane] = w;
    return w;
  };

  const killWorker = (lane) => {
    if (workers[lane]) {
      workers[lane].terminate();
      workers[lane] = null;
    }
  };

  return {
    supported,
    encode(job, lane) {
      if (terminated || (signal && signal.aborted)) {
        const err = new Error("Cancelled");
        err.name = "AbortError";
        return Promise.reject(err);
      }
      if (!supported) return encodeOnMain(job);
      return new Promise((resolve, reject) => {
        const id = ++seq;
        const w = ensureWorker(lane);
        const cleanup = () => signal && signal.removeEventListener("abort", onAbort);
        const onAbort = () => {
          if (pending[lane] && pending[lane].id === id) {
            pending[lane] = null;
            clearTimeout(timer);
            killWorker(lane);
            const err = new Error("Cancelled");
            err.name = "AbortError";
            reject(err);
          }
        };
        const timer = setTimeout(() => {
          if (pending[lane] && pending[lane].id === id) {
            pending[lane] = null;
            cleanup();
            killWorker(lane);
            reject(new Error("Encode timed out"));
          }
        }, 60000);
        pending[lane] = { id, resolve, reject, timer, cleanup };
        if (signal) signal.addEventListener("abort", onAbort, { once: true });
        w.postMessage({ id, file: job.file, quality: job.quality, scale: job.scale, type: job.type, matte: "#ffffff" });
      });
    },
    terminate() {
      terminated = true;
      for (let lane = 0; lane < 2; lane += 1) {
        const p = pending[lane];
        pending[lane] = null;
        if (p) {
          clearTimeout(p.timer);
          p.cleanup();
          const err = new Error("Cancelled");
          err.name = "AbortError";
          p.reject(err);
        }
        killWorker(lane);
      }
      if (url) URL.revokeObjectURL(url);
    },
  };
}

function formatGain(src, out, isGraphic) {
  if (out === src) return src === "image/webp" ? 0.97 : 1;
  if (out === "image/webp") {
    if (src === "image/jpeg") return 0.7;
    if (src === "image/png") return isGraphic ? 0.3 : 0.42;
    return 0.97;
  }
  if (out === "image/jpeg") {
    if (src === "image/png") return isGraphic ? 0.35 : 0.5;
    if (src === "image/webp") return 1.3;
    return 1;
  }
  if (src === "image/png") return 1;
  if (src === "image/jpeg") return isGraphic ? 1.6 : 2.4;
  return isGraphic ? 1.4 : 2.0;
}

function resolveOutType(item, format, webpOK) {
  const src = normalizeType(item.file.type);
  if (format === "original") return src;
  if (format === "jpg") return "image/jpeg";
  if (format === "png") return "image/png";
  if (format === "webp") return webpOK ? "image/webp" : item.hasAlpha ? "image/png" : "image/jpeg";
  if (webpOK) return "image/webp";
  return src === "image/png" ? "image/png" : "image/jpeg";
}

export function decidePlan(item, budget, settings, webpOK) {
  const src = normalizeType(item.file.type);
  const outType = resolveOutType(item, settings.format, webpOK);
  const flattened = outType === "image/jpeg" && item.hasAlpha;
  const detail = Number.isFinite(item.detail) ? item.detail : 0.3;
  const isGraphic = detail < 0.12;
  const gain = formatGain(src, outType, isGraphic);
  const orig = item.size;
  const floor = clamp(settings.quality, 0.1, 0.95);

  const base = { outType, flattened, budget, keepOriginal: false, bestEffort: false, scale: 1, q: floor, predicted: orig };

  if (item.locked) {
    return { ...base, q: 1, keepOriginal: true, predicted: orig, reason: "protected" };
  }

  if (outType === "image/png") {
    base.q = 1;
    if (budget == null) {
      base.predicted = Math.max(6 * 1024, orig * gain);
      base.keepOriginal = (settings.format === "auto" || settings.format === "original") && base.predicted >= orig * 0.98;
      if (base.keepOriginal) base.predicted = orig;
      return base;
    }
    const r = budget / orig;
    if (r >= 0.97) return { ...base, keepOriginal: true, predicted: orig };
    if (settings.smartResize) base.scale = clamp(Math.sqrt(Math.max(0.02, r / gain)), 0.3, 1);
    base.predicted = Math.max(6 * 1024, orig * gain * Math.pow(base.scale, 1.9));
    base.bestEffort = base.predicted > budget * 1.06;
    return base;
  }

  const qRef = src === "image/png" ? 1 : src === "image/webp" ? 0.88 : 0.9;
  const k = 1.6 + detail * 1.4;

  if (budget == null) {
    base.q = clamp(settings.quality, 0.1, 0.95);
    base.predicted = Math.max(6 * 1024, orig * gain * Math.pow(base.q / qRef, k));
    base.keepOriginal = (settings.format === "auto" || settings.format === "original") && base.predicted >= orig * 0.98;
    if (base.keepOriginal) base.predicted = orig;
    return base;
  }

  const r = budget / orig;
  if (r >= 0.97) return { ...base, q: 1, keepOriginal: true, predicted: orig };

  base.q = clamp(qRef * Math.pow(Math.max(0.005, r / gain), 1 / k), floor, 0.95);
  const predAtQ = orig * gain * Math.pow(base.q / qRef, k);
  if (predAtQ > budget * 1.02 && settings.smartResize) base.scale = clamp(Math.pow(budget / predAtQ, 1 / 1.9), 0.3, 1);
  base.predicted = Math.max(6 * 1024, predAtQ * Math.pow(base.scale, 1.9));
  base.bestEffort = base.predicted > budget * 1.06;
  return base;
}

export function planBatch(items, settings, targetBytes, webpOK) {
  const totalOrig = items.reduce((s, it) => s + it.size, 0);
  const plans = new Map();
  let totalPredicted = 0;
  let keepCount = 0;
  let flattenCount = 0;
  let bestEffortCount = 0;
  let lockedCount = 0;
  for (const it of items) {
    const budget = targetBytes != null && totalOrig > 0 ? (targetBytes * it.size * 0.94) / totalOrig : null;
    const plan = decidePlan(it, budget, settings, webpOK);
    plans.set(it.id, plan);
    totalPredicted += plan.keepOriginal ? it.size : plan.predicted;
    if (plan.keepOriginal) keepCount += 1;
    if (it.locked) lockedCount += 1;
    if (plan.flattened && !plan.keepOriginal) flattenCount += 1;
    if (plan.bestEffort) bestEffortCount += 1;
  }
  return { plans, totalPredicted, keepCount, flattenCount, bestEffortCount, lockedCount, totalOrig };
}

function originalResult(item, extra = {}) {
  return {
    blob: item.file,
    size: item.size,
    type: normalizeType(item.file.type),
    quality: 1,
    scale: 1,
    width: item.width,
    height: item.height,
    keptOriginal: false,
    fallback: false,
    flattened: false,
    ...extra,
  };
}

async function libFallback(item, plan, signal) {
  const options = {
    initialQuality: plan.q,
    fileType: plan.outType,
    useWebWorker: true,
    maxSizeMB: 1e-6,
    maxIterationCount: 0,
    alwaysKeepResolution: true,
    preserveExif: false,
    signal,
  };
  if (plan.scale < 0.999) {
    options.maxWidthOrHeight = Math.max(32, Math.round(Math.max(item.width, item.height) * plan.scale));
  }
  const blob = await imageCompression(item.file, options);
  const long = Math.max(item.width, item.height);
  const f = plan.scale < 0.999 ? Math.min(1, options.maxWidthOrHeight / long) : 1;
  return {
    blob,
    width: Math.max(1, Math.round(item.width * f)),
    height: Math.max(1, Math.round(item.height * f)),
    type: blob.type || plan.outType,
  };
}

export async function runBatch({ items, settings, targetBytes, signal, onPlan, onStart, onSettle }) {
  const webpOK = await detectWebPSupport();
  const pool = createEncoderPool(signal);
  const results = new Map();
  const warnings = [];
  const totalOrig = items.reduce((s, it) => s + it.size, 0);
  let idx = 0;
  let spent = 0;
  let reserved = 0;
  let remainingOrig = totalOrig;
  let encodes = 0;
  let flattenNoted = false;

  if (!webpOK && (settings.format === "webp" || settings.format === "auto")) {
    warnings.push({ tone: "sky", message: "This browser cannot encode WebP — using JPG/PNG instead." });
  }
  const lockedCount = items.filter((it) => it.locked).length;
  if (lockedCount > 0) {
    warnings.push({ tone: "sky", message: `${lockedCount} protected image${lockedCount > 1 ? "s" : ""} kept untouched and counted at full size.` });
  }

  const lane = async (laneIdx) => {
    while (true) {
      if (signal.aborted) return;
      if (idx >= items.length) return;
      const it = items[idx];
      idx += 1;

      const share = remainingOrig > 0 ? it.size / remainingOrig : 0;
      const budget = targetBytes != null ? Math.max(0, targetBytes - spent - reserved) * share * 0.94 : null;
      remainingOrig -= it.size;

      const plan = decidePlan(it, budget, settings, webpOK);
      onPlan && onPlan(it.id, plan);
      if (plan.flattened && !plan.keepOriginal && !flattenNoted) {
        flattenNoted = true;
        warnings.push({ tone: "amber", message: "Transparent images converted to JPG are flattened onto white — JPG cannot store transparency." });
      }

      if (plan.keepOriginal) {
        const res = originalResult(it, { keptOriginal: true });
        results.set(it.id, res);
        spent += res.size;
        onSettle && onSettle(it.id, res, { skipped: true });
        continue;
      }

      reserved += plan.predicted;
      encodes += 1;
      onStart && onStart(it.id, laneIdx, plan);

      const job = { file: it.file, quality: plan.q, scale: plan.scale, type: plan.outType };
      let out = null;
      try {
        out = await pool.encode(job, laneIdx);
      } catch (err) {
        if (signal.aborted || err?.name === "AbortError") {
          reserved -= plan.predicted;
          return;
        }
        try {
          out = await encodeOnMain(job);
        } catch {
          if (!plan.flattened) {
            try {
              out = await libFallback(it, plan, signal);
            } catch {
              out = null;
            }
          }
        }
      }
      reserved -= plan.predicted;
      if (signal.aborted) return;

      let res;
      if (!out) {
        res = originalResult(it, { fallback: true });
        warnings.push({ tone: "rose", message: `“${it.name}” could not be encoded — its original was kept and counted at full size.` });
      } else {
        res = {
          blob: out.blob,
          size: out.blob.size,
          type: out.type || plan.outType,
          quality: plan.q,
          scale: plan.scale,
          width: out.width,
          height: out.height,
          keptOriginal: false,
          fallback: false,
          flattened: plan.flattened,
          bestEffort: plan.bestEffort,
        };
        if ((settings.format === "auto" || settings.format === "original") && res.size >= it.size) {
          res = originalResult(it, { keptOriginal: true });
        }
      }
      results.set(it.id, res);
      spent += res.size;
      onSettle && onSettle(it.id, res, { skipped: false });
    }
  };

  try {
    await Promise.all([lane(0), lane(1)]);
  } finally {
    pool.terminate();
  }

  let totalBytes = 0;
  let keptCount = 0;
  let fallbackCount = 0;
  for (const r of results.values()) {
    totalBytes += r.size;
    if (r.keptOriginal) keptCount += 1;
    if (r.fallback) fallbackCount += 1;
  }

  const achieved = targetBytes != null ? totalBytes <= targetBytes : null;
  if (targetBytes != null && !signal.aborted && achieved === false) {
    warnings.push({
      tone: "amber",
      message: `Single-pass result landed ${Math.round(totalBytes - targetBytes).toLocaleString()} bytes above the target. Lower the quality floor or use “Tighten & re-run” — nothing is re-compressed automatically.`,
    });
  }

  return {
    results, totalBytes, totalOrig, achieved, warnings, encodes,
    keptCount, fallbackCount, aborted: signal.aborted,
    workerEngine: pool.supported, doneCount: results.size,
  };
}