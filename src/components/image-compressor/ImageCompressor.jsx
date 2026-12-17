import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import UploadScreen from "./UploadScreen";
import ConfigureScreen from "./ConfigureScreen";
import ProcessingScreen from "./ProcessingScreen";
import ImageComparison from "./ImageComparison";
import { Stepper, ToastStack } from "./ui";
import { runBatch, planBatch } from "../../utils/compressionEngine";
import {
  MAX_FILES, MAX_FILE_BYTES, DEFAULT_SETTINGS, uid, formatBytes, formatPct, parseTarget,
  isSupportedFile, fileKey, readImageMeta, runPool, detectWebPSupport, normalizeType,
  buildZip, buildSummaryText, downloadBlob, zipFileName, outNameFor, generateSampleImages, savedPct,
} from "../../utils/imageCompressionUtils";
import ComicCompressor from "../../assets/logo.png";

function itemsReducer(state, action) {
  switch (action.type) {
    case "ADD":
      return [...state, ...action.items];
    case "INSERT": {
      const next = [...state];
      next.splice(Math.min(action.index, next.length), 0, action.item);
      return next;
    }
    case "REPLACE":
      return action.items;
    case "PATCH":
      return state.map((it) => (it.id === action.id ? { ...it, ...action.patch } : it));
    case "REMOVE":
      return state.filter((it) => it.id !== action.id);
    case "CLEAR":
      return [];
    case "QUEUE_ALL":
      return state.map((it) => ({ ...it, result: null, plan: null, status: it.status === "reading" ? "reading" : "queued" }));
    case "FINISH":
      return state.map((it) => (it.result ? it : { ...it, status: it.status === "reading" ? "reading" : "ready", plan: null }));
    default:
      return state;
  }
}

export default function ImageCompressor() {
  const [items, dispatch] = useReducer(itemsReducer, []);
  const [step, setStep] = useState("upload");
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [runState, setRunState] = useState("idle");
  const [summary, setSummary] = useState(null);
  const [inflight, setInflight] = useState({});
  const [event, setEvent] = useState("");
  const [startedAt, setStartedAt] = useState(null);
  const [compareId, setCompareId] = useState(null);
  const [hasCompared, setHasCompared] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [zip, setZip] = useState({ busy: false, percent: 0, archiveSize: null });
  const [adding, setAdding] = useState(false);
  const [samplesBusy, setSamplesBusy] = useState(false);
  const [webpOK, setWebpOK] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  const runningRef = useRef(false);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  const zipBusyRef = useRef(false);
  const toastMeta = useRef(new Map());
  const zipTickRef = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const runStateRef = useRef(runState);
  runStateRef.current = runState;
  const stepRef = useRef(step);
  stepRef.current = step;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    detectWebPSupport().then((ok) => mountedRef.current && setWebpOK(ok));
  }, []);

  /* ---------------------- header scroll shadow ---------------------- */
  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 8;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ------------------------------- toasts ------------------------------- */
  const dismissToast = useCallback((id, opts = {}) => {
    const meta = toastMeta.current.get(id);
    if (meta) {
      clearTimeout(meta.timer);
      if (!opts.skipExpire && meta.onExpire) meta.onExpire();
      toastMeta.current.delete(id);
    }
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const pushToast = useCallback((type, message, opts = {}) => {
    const id = uid();
    setToasts((prev) => [...prev.slice(-3), { id, type, message, action: opts.action || null }]);
    const timer = setTimeout(() => {
      const meta = toastMeta.current.get(id);
      if (meta?.onExpire) meta.onExpire();
      toastMeta.current.delete(id);
      if (mountedRef.current) setToasts((prev) => prev.filter((x) => x.id !== id));
    }, opts.duration || 5200);
    toastMeta.current.set(id, { timer, onExpire: opts.onExpire || null });
  }, []);

  /* ---------------------------- invalidation ---------------------------- */
  const invalidateRun = useCallback(() => {
    if (runningRef.current) return false;
    if (runStateRef.current === "done" || runStateRef.current === "cancelled") {
      dispatch({ type: "QUEUE_ALL" });
      dispatch({ type: "FINISH" });
      setSummary(null);
      setRunState("idle");
      setCompareId(null);
      setZip({ busy: false, percent: 0, archiveSize: null });
      return true;
    }
    return false;
  }, []);

  /* ------------------------------ uploading ------------------------------ */
  const addFiles = useCallback(async (fileList) => {
    if (runningRef.current) {
      pushToast("warning", "Wait for the run to finish (or cancel it) before adding files.");
      return;
    }
    const all = Array.from(fileList || []);
    if (!all.length) return;
    const rejected = [];
    const tooBig = [];
    const accepted = [];
    for (const f of all) {
      if (!isSupportedFile(f)) rejected.push(f.name);
      else if (f.size === 0 || f.size > MAX_FILE_BYTES) tooBig.push(f.name);
      else accepted.push(f);
    }
    const existing = new Set(itemsRef.current.map((it) => fileKey(it.file)));
    const fresh = [];
    let duplicates = 0;
    for (const f of accepted) {
      const key = fileKey(f);
      if (existing.has(key)) duplicates += 1;
      else { existing.add(key); fresh.push(f); }
    }
    const room = Math.max(0, MAX_FILES - itemsRef.current.length);
    const batch = fresh.slice(0, room);
    const overflow = fresh.length - batch.length;

    if (rejected.length) pushToast("error", `${rejected.length} unsupported file${rejected.length > 1 ? "s" : ""} skipped — JPG, PNG, WEBP only.`);
    if (tooBig.length) pushToast("warning", `${tooBig.length} file${tooBig.length > 1 ? "s" : ""} skipped — empty or over 80 MB.`);
    if (duplicates) pushToast("info", `${duplicates} duplicate${duplicates > 1 ? "s" : ""} skipped.`);
    if (overflow) pushToast("warning", `Queue holds ${MAX_FILES} max — ${overflow} not added.`);
    if (!batch.length) return;

    const hadResults = invalidateRun();
    const staged = batch.map((file) => ({
      id: uid(), file, name: file.name, size: file.size, width: 0, height: 0,
      hasAlpha: false, detail: 0.3, thumbUrl: null, status: "reading", result: null, plan: null, locked: false,
    }));
    dispatch({ type: "ADD", items: staged });
    if (stepRef.current === "upload") setStep("configure");
    setAdding(true);

    let ok = 0;
    let okBytes = 0;
    let bad = 0;
    await runPool(staged, async (entry) => {
      try {
        const meta = await readImageMeta(entry.file);
        if (!mountedRef.current) return;
        if (!itemsRef.current.some((it) => it.id === entry.id)) return;
        const thumbUrl = URL.createObjectURL(meta.thumbBlob);
        dispatch({
          type: "PATCH", id: entry.id,
          patch: { width: meta.width, height: meta.height, hasAlpha: meta.hasAlpha, detail: meta.detail, thumbUrl, status: "ready" },
        });
        ok += 1;
        okBytes += entry.size;
      } catch {
        bad += 1;
        if (mountedRef.current) dispatch({ type: "REMOVE", id: entry.id });
      }
    }, 4);

    if (!mountedRef.current) return;
    setAdding(false);
    if (bad) pushToast("error", `${bad} image${bad > 1 ? "s" : ""} couldn't be decoded — skipped.`);
    if (ok) pushToast("success", `Added ${ok} image${ok > 1 ? "s" : ""} · ${formatBytes(okBytes)}.`);
    if (hadResults && ok) pushToast("info", "Queue changed — compress again to refresh results.");
  }, [invalidateRun, pushToast]);

  const loadSamples = useCallback(async () => {
    if (runningRef.current || samplesBusy) return;
    setSamplesBusy(true);
    try {
      await addFiles(await generateSampleImages());
    } catch (err) {
      pushToast("error", `Sample generation failed: ${err.message}`);
    } finally {
      if (mountedRef.current) setSamplesBusy(false);
    }
  }, [addFiles, pushToast, samplesBusy]);

  /* --------------------------- item actions + undo --------------------------- */
  const removeItem = useCallback((id) => {
    if (runningRef.current) return;
    const index = itemsRef.current.findIndex((it) => it.id === id);
    if (index < 0) return;
    const item = itemsRef.current[index];
    dispatch({ type: "REMOVE", id });
    invalidateRun();
    pushToast("info", `Removed ${item.name}.`, {
      duration: 6000,
      action: {
        label: "Undo",
        onClick: () => dispatch({ type: "INSERT", index, item: { ...item, result: null, plan: null, status: "ready" } }),
      },
      onExpire: () => { if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl); },
    });
  }, [invalidateRun, pushToast]);

  const clearAll = useCallback(() => {
    if (runningRef.current) return;
    const stash = itemsRef.current.map((it) => ({ ...it, result: null, plan: null, status: "ready" }));
    dispatch({ type: "CLEAR" });
    invalidateRun();
    setSummary(null);
    setRunState("idle");
    setCompareId(null);
    setStep("upload");
    pushToast("info", `Cleared ${stash.length} image${stash.length !== 1 ? "s" : ""}.`, {
      duration: 7000,
      action: {
        label: "Undo",
        onClick: () => {
          dispatch({ type: "REPLACE", items: stash });
          setStep("configure");
        },
      },
      onExpire: () => { for (const it of stash) if (it.thumbUrl) URL.revokeObjectURL(it.thumbUrl); },
    });
  }, [invalidateRun, pushToast]);

  const toggleLock = useCallback((id) => {
    if (runningRef.current) return;
    const item = itemsRef.current.find((it) => it.id === id);
    if (!item) return;
    dispatch({ type: "PATCH", id, patch: { locked: !item.locked } });
    invalidateRun();
  }, [invalidateRun]);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    invalidateRun();
  }, [invalidateRun]);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    invalidateRun();
    pushToast("info", "Settings reset to defaults.");
  }, [invalidateRun, pushToast]);

  /* ------------------------------ compression ------------------------------ */
  const startRun = useCallback(async (overrides = {}) => {
    if (runningRef.current) return;
    const current = itemsRef.current;
    if (!current.length) { pushToast("warning", "Add some images first."); return; }
    if (current.some((it) => it.status === "reading")) { pushToast("info", "Still reading files — one moment."); return; }
    const s = { ...settingsRef.current, ...overrides };
    if (Object.keys(overrides).length) setSettings(s);
    let targetBytes = null;
    if (s.mode === "target") {
      const parsed = parseTarget(s.value, s.unit);
      if (parsed.error) { pushToast("error", parsed.error); return; }
      targetBytes = parsed.bytes;
    }

    runningRef.current = true;
    abortRef.current = new AbortController();
    setStep("process");
    setRunState("running");
    setSummary(null);
    setCompareId(null);
    setInflight({});
    setZip({ busy: false, percent: 0, archiveSize: null });
    setStartedAt(Date.now());
    setEvent(targetBytes != null
      ? `Allocating ${formatBytes(targetBytes)} across ${current.length} images…`
      : `Auto mode · quality ${Math.round(s.quality * 100)}% · spinning up 2 lanes…`);
    dispatch({ type: "QUEUE_ALL" });

    const snapshot = current.map((it) => ({
      id: it.id, file: it.file, name: it.name, size: it.size, width: it.width,
      height: it.height, hasAlpha: it.hasAlpha, detail: it.detail, locked: it.locked,
    }));
    const totalOriginal = snapshot.reduce((sum, it) => sum + it.size, 0);
    const t0 = performance.now();

    try {
      const out = await runBatch({
        items: snapshot,
        settings: s,
        targetBytes,
        signal: abortRef.current.signal,
        onPlan: (id, plan) => mountedRef.current && dispatch({ type: "PATCH", id, patch: { plan } }),
        onStart: (id, laneIdx, plan) => {
          if (!mountedRef.current) return;
          dispatch({ type: "PATCH", id, patch: { status: "encoding" } });
          setInflight((prev) => ({ ...prev, [id]: { lane: laneIdx, startedAt: Date.now() } }));
          const it = snapshot.find((x) => x.id === id);
          setEvent(`Lane ${laneIdx === 0 ? "A" : "B"} · encoding ${it?.name || "image"} at q${Math.round(plan.q * 100)}%`);
        },
        onSettle: (id, res, { skipped }) => {
          if (!mountedRef.current) return;
          dispatch({ type: "PATCH", id, patch: { result: res, status: res.fallback ? "fallback" : res.keptOriginal ? "kept" : "done" } });
          setInflight((prev) => { const next = { ...prev }; delete next[id]; return next; });
          const it = snapshot.find((x) => x.id === id);
          const pct = savedPct(it?.size || 0, res.size);
          setEvent(
            res.fallback ? `${it?.name} failed — original kept`
              : skipped || res.keptOriginal ? `${it?.name} kept original — click to verify`
                : `${it?.name} done · −${formatPct(Math.max(0, pct))} · click to compare`
          );
        },
      });
      if (!mountedRef.current) return;

      dispatch({ type: "FINISH" });
      setInflight({});
      const finishedAt = Date.now();
      const keptAll = out.doneCount === snapshot.length && out.keptCount === snapshot.length;
      setSummary({
        ...out, targetBytes, totalOriginal, count: snapshot.length, mode: s.mode,
        quality: s.quality, format: s.format, keptAll, at: finishedAt, finishedAt,
        durationMs: performance.now() - t0,
      });
      setRunState(out.aborted ? "cancelled" : "done");
      if (out.aborted) pushToast("info", `Cancelled — ${out.doneCount} finished file${out.doneCount !== 1 ? "s" : ""} kept.`);
      else if (keptAll) pushToast("success", `Already optimal — originals kept at ${formatBytes(out.totalBytes)}.`);
      else if (out.achieved === true) pushToast("success", `Target achieved — verified ${formatBytes(out.totalBytes)} ≤ ${formatBytes(targetBytes)}.`);
      else if (out.achieved === false) pushToast("warning", `Landed at ${formatBytes(out.totalBytes)} — ${formatBytes(out.totalBytes - targetBytes)} over target.`);
      else pushToast("success", `Done in ${((performance.now() - t0) / 1000).toFixed(1)}s — saved ${formatPct(Math.max(0, savedPct(totalOriginal, out.totalBytes)))}.`);
    } catch (err) {
      if (!mountedRef.current) return;
      dispatch({ type: "FINISH" });
      setInflight({});
      setRunState("idle");
      setStep("configure");
      pushToast("error", `Compression failed: ${err.message || "unexpected error"}`);
    } finally {
      runningRef.current = false;
      abortRef.current = null;
    }
  }, [pushToast]);

  const cancelRun = useCallback(() => abortRef.current?.abort(), []);

  const tightenRun = useCallback(() => {
    const newQuality = Math.max(0.1, settingsRef.current.quality - 0.12);
    startRun({ quality: newQuality, smartResize: true, mode: "target" });
  }, [startRun]);

  /* ------------------------------- navigation ------------------------------- */
  const navigate = useCallback((key) => {
    if (runningRef.current) return;
    if (key === "process") return;
    if (key === "configure" && itemsRef.current.length === 0) return;
    if (stepRef.current === "process") {
      const had = invalidateRun();
      if (had) pushToast("info", "Results cleared — adjust and compress again.");
    }
    setStep(key);
  }, [invalidateRun, pushToast]);

  const adjustSettings = useCallback(() => {
    invalidateRun();
    setStep("configure");
  }, [invalidateRun]);

  const newBatch = useCallback(() => {
    for (const it of itemsRef.current) if (it.thumbUrl) URL.revokeObjectURL(it.thumbUrl);
    dispatch({ type: "CLEAR" });
    setSummary(null);
    setRunState("idle");
    setCompareId(null);
    setInflight({});
    setHasCompared(false);
    setStep("upload");
  }, []);

  /* ------------------------------- downloads ------------------------------- */
  const downloadOne = useCallback((item) => {
    if (!item.result) return;
    const type = item.result.keptOriginal || item.result.fallback ? normalizeType(item.file.type) : item.result.type;
    const name = outNameFor(item, type);
    downloadBlob(item.result.blob, name);
    pushToast("success", `Saved ${name} · ${formatBytes(item.result.size)}.`);
  }, [pushToast]);

  const handleZip = useCallback(async () => {
    if (zipBusyRef.current || !summary || runStateRef.current === "running") return;
    zipBusyRef.current = true;
    setZip({ busy: true, percent: 0, archiveSize: null });
    try {
      const withResults = itemsRef.current.filter((it) => it.result);
      const { blob, count } = await buildZip(withResults, summary, (percent) => {
        const now = performance.now();
        if (now - zipTickRef.current > 80 || percent >= 100) {
          zipTickRef.current = now;
          if (mountedRef.current) setZip((z) => ({ ...z, percent }));
        }
      });
      if (!mountedRef.current) return;
      downloadBlob(blob, zipFileName(summary));
      setZip({ busy: false, percent: 100, archiveSize: blob.size });
      pushToast("success", `ZIP downloaded — ${count} files · ${formatBytes(blob.size)}.`);
    } catch (err) {
      if (mountedRef.current) {
        setZip({ busy: false, percent: 0, archiveSize: null });
        pushToast("error", `ZIP failed: ${err.message}`);
      }
    } finally {
      zipBusyRef.current = false;
    }
  }, [summary, pushToast]);

  const copySummary = useCallback(async () => {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(buildSummaryText(itemsRef.current, summary));
      pushToast("success", "Batch summary copied to clipboard.");
    } catch {
      pushToast("error", "Clipboard unavailable in this browser.");
    }
  }, [summary, pushToast]);

  /* ------------------------------ global effects ------------------------------ */
  useEffect(() => {
    mountedRef.current = true;
    const meta = toastMeta.current;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      for (const it of itemsRef.current) if (it.thumbUrl) URL.revokeObjectURL(it.thumbUrl);
      for (const m of meta.values()) {
        clearTimeout(m.timer);
        if (m.onExpire) m.onExpire();
      }
      meta.clear();
    };
  }, []);

  useEffect(() => {
    const onPaste = (e) => {
      if (runningRef.current) return;
      const files = e.clipboardData?.files;
      if (files && files.length) addFiles(files);
    };
    const preventNav = (e) => {
      if (Array.from(e.dataTransfer?.types || []).includes("Files")) e.preventDefault();
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", preventNav);
    window.addEventListener("drop", preventNav);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", preventNav);
      window.removeEventListener("drop", preventNav);
    };
  }, [addFiles]);

  /* -------------------------------- derived -------------------------------- */
  const totalOriginal = useMemo(() => items.reduce((s, it) => s + it.size, 0), [items]);
  const readingCount = useMemo(() => items.filter((it) => it.status === "reading").length, [items]);
  const targetParse = useMemo(() => parseTarget(settings.value, settings.unit), [settings.value, settings.unit]);
  const estimate = useMemo(
    () => planBatch(items, settings, settings.mode === "target" && !targetParse.error ? targetParse.bytes : null, webpOK),
    [items, settings, targetParse, webpOK]
  );
  const comparable = useMemo(() => items.filter((it) => it.result), [items]);
  const compareIndex = compareId ? comparable.findIndex((it) => it.id === compareId) : -1;
  const compareItem = compareIndex >= 0 ? comparable[compareIndex] : null;

  const openCompare = useCallback((id) => {
    setHasCompared(true);
    setCompareId(id);
  }, []);
  const closeCompare = useCallback(() => setCompareId(null), []);

  return (
    <div className="relative min-h-screen">
      {/* ---------- Scroll-aware glass header ---------- */}
      <header
        className={[
          "sticky top-0 z-40 py-2 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-out",
          scrolled
            ? "border-b border-white/60 bg-white/70 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_1px_0_0_rgba(255,255,255,0.7)_inset,0_8px_32px_-12px_rgba(15,23,42,0.18)] supports-[backdrop-filter]:bg-white/60"
            : "border-b border-transparent bg-transparent backdrop-blur-0 shadow-none",
        ].join(" ")}
      >
        {/* Soft liquid glow blobs behind the glass */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
        </div>

        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          {/* Logo */}
          <a
            href="#"
            className="group relative flex shrink-0 items-center gap-2.5 rounded-full pr-2 transition-transform duration-300 hover:scale-[1.02]"
            aria-label="CosmicCompress home"
          >
            <span className="absolute inset-0 -z-10 rounded-full bg-white/50 opacity-0 blur-md transition-opacity duration-300 group-hover:opacity-100" />
            <img
              src={ComicCompressor}
              alt="CosmicCompress logo"
              className="h-13 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
            />
          </a>

          {/* --- PC: inline stepper in the same row --- */}
          <div className="hidden min-w-0 flex-1 items-center justify-center md:flex">
            <div
              className="
                rounded-full border border-white/60 bg-white
                px-4 py-1.5 shadow-[0_1px_0_0_rgba(255,255,255,0.7)_inset]
                backdrop-blur-xl
              "
            >
              <Stepper
                step={step}
                itemsCount={items.length}
                running={runState === "running"}
                onNavigate={navigate}
              />
            </div>
          </div>

          {/* --- Right cluster --- */}
          <div className="ml-auto flex items-center gap-2">
            {items.length > 0 && (
              <span className="hidden items-center gap-1.5 rounded-full border border-stone-200/70 bg-white/70 px-3 py-1 font-mono text-[11px] font-semibold text-stone-700 shadow-sm backdrop-blur-md sm:inline-flex">
                {items.length} · {formatBytes(totalOriginal)}
              </span>
            )}

            <span
              className="
                hidden items-center gap-1.5 rounded-full
                border border-emerald-200/80
                bg-gradient-to-br from-emerald-50/90 to-emerald-100/70
                px-3 py-1 text-[11px] font-semibold text-emerald-700
                shadow-[0_1px_0_0_rgba(255,255,255,0.8)_inset,0_4px_16px_-6px_rgba(16,185,129,0.45)]
                backdrop-blur-md
                md:inline-flex
              "
            >
              <ShieldCheck size={13} className="text-emerald-600" />
              100% Safe
            </span>
          </div>
        </div>

        {/* --- Mobile: stepper row below --- */}
        <div className="border-t border-white/40 px-4 py-2 sm:px-6 md:hidden">
          <div
            className="
              rounded-full border border-white/60 bg-white/50
              px-3 py-1.5
            "
          >
            <Stepper
              step={step}
              itemsCount={items.length}
              running={runState === "running"}
              onNavigate={navigate}
            />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <div key={step} className="anim-screen">
          {step === "upload" && (
            <UploadScreen
              onFiles={addFiles}
              onSamples={loadSamples}
              samplesBusy={samplesBusy}
              adding={adding}
              items={items}
              onContinue={() => setStep("configure")}
            />
          )}
          {step === "configure" && (
            <ConfigureScreen
              items={items}
              settings={settings}
              onChange={updateSettings}
              onFiles={addFiles}
              onRemove={removeItem}
              onClear={clearAll}
              onBack={() => setStep("upload")}
              onCompress={() => startRun()}
              estimate={estimate}
              readingCount={readingCount}
              targetParse={targetParse}
              webpOK={webpOK}
              onToggleLock={toggleLock}
              onResetSettings={resetSettings}
            />
          )}
          {step === "process" && (
            <ProcessingScreen
              items={items}
              runState={runState}
              settings={settings}
              targetBytes={summary ? summary.targetBytes : settings.mode === "target" && !targetParse.error ? targetParse.bytes : null}
              summary={summary}
              inflight={inflight}
              event={event}
              zip={zip}
              startedAt={startedAt}
              hasCompared={hasCompared}
              onCancel={cancelRun}
              onZip={handleZip}
              onRerun={() => startRun()}
              onTighten={tightenRun}
              onAdjust={adjustSettings}
              onNewBatch={newBatch}
              onDownload={downloadOne}
              onCompare={openCompare}
              onCopySummary={copySummary}
            />
          )}
        </div>
      </main>

      <footer className="relative z-10 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pb-8 text-xs text-stone-500 sm:px-6">
        <span>CosmicCompress — everything runs in your browser.</span>
        <span className="font-mono">single pass · 2 lanes · quality lens with diff heat</span>
        <span>No uploads. No tracking. No storage.</span>
      </footer>

      {compareItem && (
        <ImageComparison
          item={compareItem}
          onClose={closeCompare}
          onPrev={() => compareIndex > 0 && setCompareId(comparable[compareIndex - 1].id)}
          onNext={() => compareIndex < comparable.length - 1 && setCompareId(comparable[compareIndex + 1].id)}
          hasPrev={compareIndex > 0}
          hasNext={compareIndex < comparable.length - 1}
          position={compareIndex + 1}
          total={comparable.length}
          onDownload={downloadOne}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}