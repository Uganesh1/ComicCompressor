import { useCallback, useEffect, useRef, useState } from "react";
import {
  X, ChevronLeft, ChevronRight, ChevronsLeftRight, Columns2, Activity,
  Download, Loader2, FileImage, ZoomIn, ZoomOut, Maximize2, RotateCcw, MousePointer2,
} from "lucide-react";
import { Chip, IconBtn, cx } from "./ui";
import { formatBytes, formatPct, savedPct, extensionFor, clamp } from "../../utils/imageCompressionUtils";

const MIN_ZOOM = 1;
const MAX_ZOOM = 6;
const DIFF_CAP = 1400;

const VIEWS = [
  { key: "slider", icon: ChevronsLeftRight, label: "Slider", hint: "Drag the bar to reveal original vs compressed" },
  { key: "split", icon: Columns2, label: "Side by side", hint: "Synced zoom & pan on both panels" },
  { key: "diff", icon: Activity, label: "Diff heat", hint: "Amplified pixel changes — bright = changed" },
];

const HEAT_STOPS = [
  [0, [15, 23, 28]],
  [0.12, [20, 163, 194]],
  [0.45, [217, 38, 169]],
  [0.78, [245, 158, 11]],
  [1, [255, 255, 255]],
];

function heatColor(t) {
  for (let i = 1; i < HEAT_STOPS.length; i += 1) {
    if (t <= HEAT_STOPS[i][0]) {
      const [t0, c0] = HEAT_STOPS[i - 1];
      const [t1, c1] = HEAT_STOPS[i];
      const f = (t - t0) / (t1 - t0 || 1);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
      ];
    }
  }
  return HEAT_STOPS[HEAT_STOPS.length - 1][1];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("decode failed"));
    img.src = src;
  });
}

export default function ImageComparison({ item, onClose, onPrev, onNext, hasPrev, hasNext, position, total, onDownload }) {
  const [view, setView] = useState("slider");
  const [pos, setPos] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [urls, setUrls] = useState(null);
  const [amp, setAmp] = useState(5);
  const [diffBusy, setDiffBusy] = useState(false);
  const [diffStats, setDiffStats] = useState(null);

  const stageRef = useRef(null);
  const panelRef = useRef(null);
  const diffCanvasRef = useRef(null);
  const diffRawRef = useRef(null);
  const dragRef = useRef(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const viewRef = useRef(view);
  viewRef.current = view;

  const result = item.result;
  const pct = savedPct(item.size, result.size);
  const outType = result.keptOriginal || result.fallback ? item.file.type : result.type;
  const formatLabel = extensionFor(outType).replace(".", "").toUpperCase();
  const transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;

  /* lazily create full-size URLs, revoke on close / navigation */
  useEffect(() => {
    const original = URL.createObjectURL(item.file);
    const compressed = result ? URL.createObjectURL(result.blob) : null;
    setUrls({ original, compressed });
    return () => {
      URL.revokeObjectURL(original);
      if (compressed) URL.revokeObjectURL(compressed);
    };
  }, [item.id, item.file, result]);

  /* reset inspection state per image */
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPos(50);
    setDiffStats(null);
    diffRawRef.current = null;
  }, [item.id]);

  const clampPan = useCallback((p, z, rect) => {
    if (!rect) return { x: 0, y: 0 };
    const w = viewRef.current === "split" ? rect.width / 2 : rect.width;
    const maxX = ((z - 1) * w) / 2;
    const maxY = ((z - 1) * rect.height) / 2;
    return { x: clamp(p.x, -maxX, maxX), y: clamp(p.y, -maxY, maxY) };
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPos(50);
  }, []);

  const applyZoom = useCallback((next) => {
    const rect = stageRef.current?.getBoundingClientRect();
    const z = clamp(next, MIN_ZOOM, MAX_ZOOM);
    setZoom(z);
    setPan((p) => (z === 1 ? { x: 0, y: 0 } : clampPan(p, z, rect)));
  }, [clampPan]);

  /* wheel zoom (non-passive) */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      applyZoom(zoomRef.current * factor);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [applyZoom, urls]);

  /* keyboard: shortcuts + focus trap */
  useEffect(() => {
    panelRef.current?.focus();
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
      if (e.key === "Tab") {
        const focusables = panelRef.current?.querySelectorAll('button, [href], input, select, [tabindex]:not([tabindex="-1"])');
        if (!focusables || focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        return;
      }
      if (e.target?.closest?.("[data-handle]")) return;
      switch (e.key) {
        case "ArrowLeft": e.preventDefault(); hasPrev && onPrev(); break;
        case "ArrowRight": e.preventDefault(); hasNext && onNext(); break;
        case "[": e.preventDefault(); setPos((p) => clamp(p - 3, 0, 100)); break;
        case "]": e.preventDefault(); setPos((p) => clamp(p + 3, 0, 100)); break;
        case "+": case "=": e.preventDefault(); applyZoom(zoomRef.current * 1.25); break;
        case "-": case "_": e.preventDefault(); applyZoom(zoomRef.current / 1.25); break;
        case "0": e.preventDefault(); resetView(); break;
        case "s": case "S": setView("slider"); break;
        case "b": case "B": setView("split"); break;
        case "d": case "D": setView("diff"); break;
        default: break;
      }
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, onPrev, onNext, hasPrev, hasNext, applyZoom, resetView]);

  /* diff computation (once per image), recolor on amp change */
  useEffect(() => {
    if (view !== "diff" || !urls) return undefined;
    let cancelled = false;
    setDiffBusy(true);
    const timer = setTimeout(async () => {
      try {
        const [o, c] = await Promise.all([loadImage(urls.original), loadImage(urls.compressed)]);
        if (cancelled) return;
        const cw = c.naturalWidth || o.naturalWidth || 1;
        const ch = c.naturalHeight || o.naturalHeight || 1;
        const cap = Math.min(1, DIFF_CAP / Math.max(cw, ch));
        const w = Math.max(1, Math.round(cw * cap));
        const h = Math.max(1, Math.round(ch * cap));
        const ca = document.createElement("canvas");
        const cb = document.createElement("canvas");
        ca.width = cb.width = w;
        ca.height = cb.height = h;
        const cxa = ca.getContext("2d", { willReadFrequently: true });
        const cxb = cb.getContext("2d", { willReadFrequently: true });
        cxa.drawImage(o, 0, 0, w, h);
        cxb.drawImage(c, 0, 0, w, h);
        const da = cxa.getImageData(0, 0, w, h).data;
        const db = cxb.getImageData(0, 0, w, h).data;
        const d = new Uint8ClampedArray(w * h);
        let sum = 0;
        let max = 0;
        for (let i = 0; i < d.length; i += 1) {
          const j = i * 4;
          const dd = Math.max(
            Math.abs(da[j] - db[j]),
            Math.abs(da[j + 1] - db[j + 1]),
            Math.abs(da[j + 2] - db[j + 2]),
            Math.abs(da[j + 3] - db[j + 3])
          );
          d[i] = dd;
          sum += dd;
          if (dd > max) max = dd;
        }
        diffRawRef.current = { d, w, h };
        setDiffStats({ mean: sum / d.length, max, w, h });
      } catch {
        if (!cancelled) setDiffStats(null);
      } finally {
        if (!cancelled) setDiffBusy(false);
      }
    }, 40);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [view, urls, item.id]);

  useEffect(() => {
    const raw = diffRawRef.current;
    const canvas = diffCanvasRef.current;
    if (!raw || !canvas || view !== "diff") return;
    canvas.width = raw.w;
    canvas.height = raw.h;
    const ctx = canvas.getContext("2d");
    const out = ctx.createImageData(raw.w, raw.h);
    for (let i = 0; i < raw.d.length; i += 1) {
      const t = clamp((raw.d[i] / 255) * amp, 0, 1);
      const [r, g, b] = heatColor(t);
      const j = i * 4;
      out.data[j] = r;
      out.data[j + 1] = g;
      out.data[j + 2] = b;
      out.data[j + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
  }, [amp, diffStats, view]);

  /* pointer: split drag at 1×, pan when zoomed */
  const updateSplit = (clientX) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setPos(clamp(((clientX - rect.left) / rect.width) * 100, 0, 100));
  };

  const onPointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const isHandle = Boolean(e.target.closest?.("[data-handle]"));
    const zoomed = zoomRef.current > 1;
    const mode = isHandle ? "split" : zoomed ? "pan" : view === "slider" ? "split" : "none";
    if (mode === "none") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, pan: { ...panRef.current } };
    if (mode === "split") updateSplit(e.clientX);
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.mode === "split") updateSplit(e.clientX);
    else if (d.mode === "pan") {
      const rect = stageRef.current?.getBoundingClientRect();
      setPan(clampPan({ x: d.pan.x + (e.clientX - d.startX), y: d.pan.y + (e.clientY - d.startY) }, zoomRef.current, rect));
    }
  };

  const endDrag = () => { dragRef.current = null; };

  const stageCursor = zoom > 1 ? "cursor-grab active:cursor-grabbing" : view === "slider" ? "cursor-ew-resize" : "cursor-default";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6" role="dialog" aria-modal="true" aria-label={`Before and after comparison of ${item.name}`}>
      <div className="absolute inset-0 bg-stone-950/55 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="anim-pop relative z-10 flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl outline-none"
      >
        {/* header */}
        <div className="flex items-center gap-3 border-b border-stone-200/70 p-3 sm:p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-lab-100 bg-linear-to-br from-lab-50 to-dye-50 text-lab-700">
            <FileImage size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-sm font-semibold text-stone-900 sm:text-base" title={item.name}>{item.name}</h2>
            <p className="truncate font-mono text-[10px] text-stone-500 sm:text-[11px]">
              {item.width}×{item.height} · {formatBytes(item.size)} → {result.width}×{result.height} · {formatBytes(result.size)}
            </p>
          </div>
          <div className="flex items-center gap-0.5 sm:gap-1">
            <IconBtn icon={ChevronLeft} label="Previous image (←)" disabled={!hasPrev} onClick={onPrev} />
            <span className="whitespace-nowrap font-mono text-xs text-stone-500">{position}/{total}</span>
            <IconBtn icon={ChevronRight} label="Next image (→)" disabled={!hasNext} onClick={onNext} />
            <IconBtn icon={X} label="Close (Esc)" onClick={onClose} className="ml-1" />
          </div>
        </div>

        {/* toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/70 bg-stone-50/60 px-3 py-2 sm:px-4">
          <div className="flex rounded-lg border border-stone-200 bg-white p-0.5" role="tablist" aria-label="Comparison view">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={view === v.key}
                title={v.hint}
                onClick={() => setView(v.key)}
                className={cx(
                  "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-all sm:px-3",
                  view === v.key ? "bg-linear-to-r from-lab-600 to-dye-600 text-white shadow-sm" : "text-stone-500 hover:text-lab-700"
                )}
              >
                <v.icon size={14} />
                <span className="hidden sm:inline">{v.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <div className="flex items-center rounded-lg border border-stone-200 bg-white">
              <IconBtn icon={ZoomOut} label="Zoom out (−)" disabled={zoom <= MIN_ZOOM} onClick={() => applyZoom(zoom / 1.25)} />
              <span className="w-12 text-center font-mono text-xs font-bold text-stone-700">{zoom.toFixed(1)}×</span>
              <IconBtn icon={ZoomIn} label="Zoom in (+)" disabled={zoom >= MAX_ZOOM} onClick={() => applyZoom(zoom * 1.25)} />
              <IconBtn icon={Maximize2} label="Fit (0)" disabled={zoom === 1 && pan.x === 0 && pan.y === 0} onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} />
            </div>
            <IconBtn icon={RotateCcw} label="Reset view" onClick={resetView} />
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-stone-900 px-3 text-xs font-semibold text-white transition-all hover:bg-lab-700 active:scale-95"
            >
              <Download size={13} /> <span className="hidden sm:inline">Save image</span>
            </button>
          </div>
        </div>

        {/* stage */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <div
            ref={stageRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onDoubleClick={resetView}
            className={cx(
              "relative h-[46vh] min-h-[240px] select-none overflow-hidden rounded-xl border border-stone-200 sm:h-[52vh]",
              view === "diff" ? "bg-stone-950" : "checker",
              stageCursor
            )}
            style={{ touchAction: "none" }}
          >
            {!urls ? (
              <div className="grid h-full place-items-center">
                <Loader2 size={26} className="animate-spin text-lab-500" />
              </div>
            ) : view === "slider" ? (
              <>
                <div className="absolute inset-0 overflow-hidden">
                  <div className="absolute inset-0 transition-transform duration-100" style={{ transform }}>
                    <img src={urls.compressed} alt={`Compressed ${item.name}`} draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
                  </div>
                </div>
                <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
                  <div className="absolute inset-0 transition-transform duration-100" style={{ transform }}>
                    <img src={urls.original} alt={`Original ${item.name}`} draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
                  </div>
                </div>
                <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-stone-900/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-sm sm:text-[11px]">
                  Original · {formatBytes(item.size)}
                </span>
                <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-lab-700/85 px-2.5 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-sm sm:text-[11px]">
                  Compressed · {formatBytes(result.size)}
                </span>
                <div className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)]" style={{ left: `${pos}%` }}>
                  <button
                    type="button"
                    data-handle
                    role="slider"
                    aria-label="Comparison position"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(pos)}
                    onKeyDown={(e) => {
                      const step = e.shiftKey ? 10 : 2;
                      if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); setPos((p) => clamp(p - step, 0, 100)); }
                      if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); setPos((p) => clamp(p + step, 0, 100)); }
                      if (e.key === "Home") { e.preventDefault(); setPos(0); }
                      if (e.key === "End") { e.preventDefault(); setPos(100); }
                    }}
                    className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full border-2 border-lab-500 bg-white text-lab-700 shadow-lift transition-transform hover:scale-110"
                  >
                    <ChevronsLeftRight size={18} />
                  </button>
                </div>
                <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-stone-900/70 px-3 py-1 font-mono text-[10px] text-white backdrop-blur-sm">
                  {zoom > 1 ? "drag to pan · handle moves the split" : "drag anywhere to compare"} · scroll to zoom
                </span>
              </>
            ) : view === "split" ? (
              <div className="grid h-full grid-cols-2 gap-1.5">
                {[
                  { src: urls.original, label: `Original · ${formatBytes(item.size)}`, tone: "bg-stone-900/75" },
                  { src: urls.compressed, label: `Compressed · ${formatBytes(result.size)}`, tone: "bg-lab-700/85" },
                ].map((p) => (
                  <div key={p.label} className="checker relative overflow-hidden rounded-lg border border-stone-200/60">
                    <div className="absolute inset-0 transition-transform duration-100" style={{ transform }}>
                      <img src={p.src} alt={p.label} draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
                    </div>
                    <span className={cx("pointer-events-none absolute left-2 top-2 rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold text-white backdrop-blur-sm sm:text-[11px]", p.tone)}>
                      {p.label}
                    </span>
                  </div>
                ))}
                <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-stone-900/70 px-3 py-1 font-mono text-[10px] text-white backdrop-blur-sm">
                  synced zoom · scroll to zoom · drag to pan
                </span>
              </div>
            ) : (
              <>
                <div className="absolute inset-0 transition-transform duration-100" style={{ transform }}>
                  <canvas ref={diffCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
                </div>
                {diffBusy && (
                  <div className="absolute inset-0 grid place-items-center bg-stone-950/60">
                    <div className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur">
                      <Loader2 size={15} className="animate-spin" /> Computing pixel differences…
                    </div>
                  </div>
                )}
                {!diffBusy && diffStats && (
                  <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-sm sm:text-[11px]">
                    mean Δ {diffStats.mean.toFixed(2)} / 255 · max {diffStats.max} · {diffStats.w}×{diffStats.h}
                  </span>
                )}
                {!diffBusy && !diffStats && (
                  <div className="absolute inset-0 grid place-items-center text-xs text-stone-400">Difference map unavailable for this image.</div>
                )}
              </>
            )}
          </div>

          {/* diff controls */}
          {view === "diff" && (
            <div className="anim-rise mt-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3">
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="pp-amp" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
                  Amplify changes
                </label>
                <input
                  id="pp-amp"
                  type="range"
                  min="1"
                  max="12"
                  step="1"
                  value={amp}
                  onChange={(e) => setAmp(Number(e.target.value))}
                  className="pp-range pp-range-sm min-w-[140px] flex-1"
                  style={{ "--fill": `${((amp - 1) / 11) * 100}%` }}
                />
                <span className="rounded-lg bg-dye-50 px-2 py-0.5 font-mono text-xs font-bold text-dye-700">×{amp}</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[10px] text-stone-500">no change</span>
                <div className="pp-diff-legend h-2 flex-1 rounded-full" />
                <span className="text-[10px] text-stone-500">heavy change</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-stone-500">
                Edges and fine texture light up first — that's where compression spends its bytes. Flat areas staying dark means the saving was nearly free.
              </p>
            </div>
          )}

          {/* facts */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Chip tone="stone">Original {item.width}×{item.height}</Chip>
            <Chip tone="stone">Output {result.width}×{result.height}</Chip>
            <Chip tone="lab">{formatLabel}</Chip>
            {!result.keptOriginal && !result.fallback && <Chip tone="dye">quality {Math.round(result.quality * 100)}%</Chip>}
            {result.scale < 0.999 && <Chip tone="dye">scale {Math.round(result.scale * 100)}%</Chip>}
            {result.flattened && <Chip tone="amber">alpha → white</Chip>}
            {item.locked && <Chip tone="amber">protected</Chip>}
            {result.keptOriginal && !item.locked && <Chip tone="amber">original kept — already optimal</Chip>}
            {result.fallback && <Chip tone="rose">failed — original kept</Chip>}
            {pct > 0.05 && <Chip tone="emerald">−{formatPct(pct)} smaller</Chip>}
          </div>

          <p className="mt-2 hidden items-center gap-1.5 text-[11px] text-stone-400 sm:flex">
            <MousePointer2 size={12} />
            Drag the bar · scroll or +/− to zoom · drag to pan when zoomed · double-click or 0 resets · ←/→ switch image · [ ] nudge bar · S/B/D switch view · Esc closes
          </p>
        </div>
      </div>
    </div>
  );
}