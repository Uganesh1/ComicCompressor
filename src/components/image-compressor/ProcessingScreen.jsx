import { memo, useEffect, useMemo, useState } from "react";
import {
  Zap, Ban, Download, ArrowLeftRight, Archive, RotateCcw, ArrowLeft, Plus, Loader2,
  CheckCircle2, ShieldCheck, AlertTriangle, Sigma, Sparkles, Info, HardDrive, Target,
  TrendingDown, Gauge, Timer, Activity, FileImage, Clock3, Wand2, Search, ChevronDown,
  Copy, MousePointer2, Lock,
} from "lucide-react";
import { Card, SectionHead, Chip, Stat, Bar, SizeRunway, ProgressRing, IconBtn, cx } from "./ui";
import { formatBytes, formatPct, formatDuration, savedPct, clamp, extensionFor } from "../../utils/imageCompressionUtils";

const STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "done", label: "Finished" },
  { key: "encoding", label: "Encoding" },
  { key: "queued", label: "Queued" },
  { key: "failed", label: "Failed" },
];
const SORTS = [
  { key: "queue", label: "Queue order" },
  { key: "saving", label: "Biggest saving" },
  { key: "name", label: "Name A→Z" },
  { key: "output", label: "Output size" },
];

const ProcessCard = memo(function ProcessCard({ item, inflight, onDownload, onCompare, index, showHint }) {
  const r = item.result;
  const pct = r ? savedPct(item.size, r.size) : 0;
  const encoding = item.status === "encoding";
  const clickable = Boolean(r);
  const typeLabel = r ? extensionFor(r.keptOriginal || r.fallback ? item.file.type : r.type).replace(".", "").toUpperCase() : null;

  const open = () => clickable && onCompare(item.id);

  return (
    <div
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      aria-label={clickable ? `Open before/after comparison for ${item.name}` : undefined}
      onClick={open}
      onKeyDown={(e) => {
        if (clickable && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          open();
        }
      }}
      className={cx(
        "anim-rise group relative overflow-hidden rounded-xl border bg-white transition-all duration-300",
        clickable && "cursor-zoom-in hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-2 focus-visible:ring-lab-500",
        encoding ? "border-lab-300 shadow-lift" : r ? "border-emerald-200" : "border-stone-200",
        showHint && "anim-hint"
      )}
      style={{ animationDelay: `${Math.min(index * 25, 300)}ms` }}
    >
      <div className="checker relative aspect-[4/3]">
        {item.thumbUrl ? (
          <img
            src={item.thumbUrl}
            alt={item.name}
            draggable={false}
            className={cx("h-full w-full object-cover transition-all duration-500", encoding && "scale-[1.03]", clickable && "group-hover:scale-[1.04]")}
          />
        ) : (
          <div className="h-full w-full animate-pulse bg-stone-200" />
        )}
        {encoding && (
          <div className="absolute inset-0 overflow-hidden bg-lab-500/10">
            <span className="anim-shimmer absolute inset-y-0 w-1/2 bg-linear-to-r from-transparent via-white/70 to-transparent" />
          </div>
        )}
        {clickable && (
          <div className="absolute inset-0 grid place-items-center bg-stone-950/0 transition-colors duration-300 group-hover:bg-stone-950/35">
            <span className="flex translate-y-1 items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-stone-900 opacity-0 shadow-lift transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
              <ArrowLeftRight size={13} className="text-lab-600" /> Compare quality
            </span>
          </div>
        )}
        <span className="absolute left-1.5 top-1.5">
          {r ? (
            r.fallback ? (
              <Chip tone="rose"><AlertTriangle size={11} /> failed</Chip>
            ) : r.keptOriginal ? (
              <Chip tone="amber">{item.locked ? <Lock size={11} /> : <ShieldCheck size={11} />} {item.locked ? "protected" : "kept"}</Chip>
            ) : (
              <Chip tone="emerald"><CheckCircle2 size={11} /> −{formatPct(Math.max(0, pct))}</Chip>
            )
          ) : encoding ? (
            <Chip tone="lab"><Loader2 size={11} className="animate-spin" /> lane {inflight ? (inflight.lane === 0 ? "A" : "B") : "…"}</Chip>
          ) : (
            <Chip tone="stone"><Clock3 size={11} /> queued</Chip>
          )}
        </span>
        {item.plan && !item.plan.keepOriginal && (
          <span className="absolute right-1.5 top-1.5 rounded-md bg-stone-900/70 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white backdrop-blur-sm">
            q{Math.round(item.plan.q * 100)}{item.plan.scale < 0.999 ? ` · ${Math.round(item.plan.scale * 100)}%` : ""}
          </span>
        )}
        {showHint && (
          <span className="anim-nudge absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-dye-600 px-2 py-0.5 text-[9px] font-bold text-white shadow-lift">
            <MousePointer2 size={10} /> click to compare
          </span>
        )}
      </div>
      <div className="p-2.5">
        <p className="truncate text-xs font-medium text-stone-800" title={item.name}>{item.name}</p>
        <p className="mt-0.5 font-mono text-[10px] text-stone-500">
          {formatBytes(item.size)}
          {r && (
            <>
              {" → "}
              <span className={cx("font-bold", r.fallback ? "text-rose-600" : "text-emerald-700")}>{formatBytes(r.size)}</span>
              <span className="text-stone-400"> · {typeLabel}</span>
            </>
          )}
        </p>
        {encoding && <Bar percent={62} shimmer className="mt-2 h-1" />}
        {r && (
          <div className="mt-2 flex gap-1.5">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDownload(item); }}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-stone-900 text-[11px] font-semibold text-white transition-all hover:bg-lab-700 active:scale-95"
            >
              <Download size={12} /> Download
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onCompare(item.id); }}
              aria-label={`Compare ${item.name}`}
              title="Before / after lens"
              className="grid size-8 place-items-center rounded-lg border border-stone-200 text-stone-500 transition-all hover:border-lab-300 hover:text-lab-700 active:scale-95"
            >
              <ArrowLeftRight size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

function ProcessingScreen({
  items, runState, settings, targetBytes, summary, inflight, event, zip, startedAt, hasCompared,
  onCancel, onZip, onRerun, onTighten, onAdjust, onNewBatch, onDownload, onCompare, onCopySummary,
}) {
  const running = runState === "running";
  const done = runState === "done";
  const cancelled = runState === "cancelled";
  const [now, setNow] = useState(Date.now());
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState("queue");

  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [running]);

  const stats = useMemo(() => {
    const totalOrig = items.reduce((s, it) => s + it.size, 0);
    const settled = items.filter((it) => it.result);
    const settledOrig = settled.reduce((s, it) => s + it.size, 0);
    const outputBytes = settled.reduce((s, it) => s + it.result.size, 0);
    let creep = 0;
    for (const it of items) {
      const f = inflight[it.id];
      if (f) creep += it.size * Math.min(0.85, (now - f.startedAt) / 2500);
    }
    const percent = done
      ? 100
      : totalOrig > 0
      ? clamp(((settledOrig + (running ? creep : 0)) / totalOrig) * 100, 0, cancelled ? 100 : 99)
      : 0;
    const elapsed = startedAt ? (running ? now : summary?.finishedAt || now) - startedAt : 0;
    const speed = elapsed > 400 ? settledOrig / (elapsed / 1000) : 0;
    const eta = speed > 0 ? ((totalOrig - settledOrig) / speed) * 1000 : null;
    return { totalOrig, settledOrig, outputBytes, doneCount: settled.length, percent, elapsed, speed, eta };
  }, [items, inflight, now, running, done, cancelled, startedAt, summary]);

  const counts = useMemo(() => ({
    all: items.length,
    done: items.filter((it) => it.result).length,
    encoding: items.filter((it) => it.status === "encoding").length,
    queued: items.filter((it) => it.status === "queued").length,
    failed: items.filter((it) => it.result?.fallback).length,
  }), [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = items.filter((it) => {
      if (q && !it.name.toLowerCase().includes(q)) return false;
      if (statusFilter === "done") return Boolean(it.result);
      if (statusFilter === "encoding") return it.status === "encoding";
      if (statusFilter === "queued") return it.status === "queued";
      if (statusFilter === "failed") return Boolean(it.result?.fallback);
      return true;
    });
    if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "saving") list = [...list].sort((a, b) => (b.result ? savedPct(b.size, b.result.size) : -1) - (a.result ? savedPct(a.size, a.result.size) : -1));
    if (sort === "output") list = [...list].sort((a, b) => (a.result?.size ?? Infinity) - (b.result?.size ?? Infinity));
    return list;
  }, [items, query, statusFilter, sort]);

  const firstDoneId = items.find((it) => it.result)?.id;
  const lanes = [0, 1].map((laneIdx) => {
    const entry = Object.entries(inflight).find(([, v]) => v.lane === laneIdx);
    return { laneIdx, item: entry ? items.find((it) => it.id === entry[0]) || null : null };
  });

  const achieved = summary?.achieved;
  const overTarget = targetBytes != null && done && achieved === false;
  const keptAll = summary?.keptAll;
  const resultsCount = stats.doneCount;
  const reduction = savedPct(stats.totalOrig, stats.outputBytes);
  const formatLabel = { auto: "Auto", original: "Original", webp: "WebP", jpg: "JPG", png: "PNG" }[settings.format];

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        <Card className="relative overflow-hidden p-4 sm:p-6">
          <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-lab-500 via-sky-500 to-dye-500" />
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-8">
            <ProgressRing
              percent={stats.percent}
              state={done ? "done" : cancelled ? "cancelled" : "running"}
              doneCount={stats.doneCount}
              total={items.length}
            />
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h1 className="font-display text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
                  {done ? "Batch complete" : cancelled ? "Run cancelled" : "Compressing your batch"}
                </h1>
                <Chip tone="lab"><Zap size={11} /> 2 lanes · single pass</Chip>
              </div>
              <p key={event} aria-live="polite" className="anim-rise mt-1.5 truncate font-mono text-xs text-stone-500 max-w-50">
                {event || "Warming up engines…"}
              </p>

              <div className="mt-4 space-y-2">
                {lanes.map(({ laneIdx, item }) => (
                  <div
                    key={laneIdx}
                    className={cx(
                      "flex items-center gap-2.5 rounded-xl border p-2 transition-all duration-300",
                      item ? "border-lab-200 bg-lab-50/60" : "border-dashed border-stone-200 bg-stone-50/50"
                    )}
                  >
                    <span className={cx(
                      "grid size-7 shrink-0 place-items-center rounded-lg font-mono text-[11px] font-bold",
                      item ? "bg-linear-to-br from-lab-500 to-dye-500 text-white" : "bg-stone-200 text-stone-400"
                    )}>
                      {laneIdx === 0 ? "A" : "B"}
                    </span>
                    {item ? (
                      <>
                        <span className="checker size-8 shrink-0 overflow-hidden rounded-md border border-stone-200">
                          {item.thumbUrl && <img src={item.thumbUrl} alt="" className="h-full w-full object-cover" />}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-left text-xs font-medium text-stone-700">{item.name}</span>
                        <span className="pp-eq flex items-end gap-0.5" aria-hidden="true"><span /><span /><span /></span>
                      </>
                    ) : (
                      <span className="flex-1 text-left text-xs text-stone-400">
                        {running ? "waiting for next file…" : done ? "finished" : "idle"}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {running ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-rose-200 px-4 text-sm font-semibold text-rose-600 transition-all hover:bg-rose-50 active:scale-95"
                >
                  <Ban size={15} /> Cancel run
                </button>
              ) : (
                stats.doneCount > 0 && (
                  <p className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-lab-50 px-3 py-1.5 text-xs font-semibold text-lab-700">
                    <MousePointer2 size={13} /> Click any finished image to open the quality lens
                  </p>
                )
              )}
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionHead
            icon={FileImage}
            title="Files"
            sub={`${stats.doneCount}/${items.length} ready — click a finished image to compare, or download it instantly`}
          />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[150px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search files…"
                aria-label="Search files"
                className="h-9 w-full rounded-lg border border-stone-300 bg-white pl-8 pr-3 text-sm text-stone-800 transition-colors focus:border-lab-500"
              />
            </div>
            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort files"
                className="h-9 appearance-none rounded-lg border border-stone-300 bg-white pl-3 pr-8 text-xs font-semibold text-stone-700 transition-colors focus:border-lab-500"
              >
                {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
            </div>
            <div className="flex flex-wrap gap-1">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  aria-pressed={statusFilter === f.key}
                  className={cx(
                    "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all active:scale-95",
                    statusFilter === f.key ? "border-lab-500 bg-lab-600 text-white" : "border-stone-300 bg-white text-stone-600 hover:border-lab-400 hover:text-lab-700"
                  )}
                >
                  {f.label} <span className="font-mono opacity-70">{counts[f.key]}</span>
                </button>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-stone-300 bg-stone-50/50 px-6 py-10 text-center">
              <Search size={22} className="mx-auto text-stone-300" />
              <p className="mt-2 text-sm font-semibold text-stone-600">Nothing matches this view</p>
              <button
                type="button"
                onClick={() => { setQuery(""); setStatusFilter("all"); }}
                className="mt-2 text-xs font-semibold text-lab-700 hover:underline"
              >
                Clear search & filters
              </button>
            </div>
          ) : (
            <div className="mt-3 grid max-h-[600px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
              {visible.map((item, i) => (
                <ProcessCard
                  key={item.id}
                  item={item}
                  index={i}
                  inflight={inflight[item.id]}
                  onDownload={onDownload}
                  onCompare={onCompare}
                  showHint={!hasCompared && item.id === firstDoneId}
                />
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="lg:sticky lg:top-36 lg:col-span-5">
        <Card className="p-4 sm:p-5">
          <SectionHead
            icon={Gauge}
            title="Live dashboard"
            sub={running ? "Updating in real time" : "Final verified numbers"}
            right={<IconBtn icon={Copy} label="Copy batch summary to clipboard" onClick={onCopySummary} disabled={!summary} />}
          />

          {done && (
            keptAll ? (
              <div className="anim-pop mt-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3">
                <Info size={16} className="mt-0.5 shrink-0 text-sky-600" />
                <p className="text-xs leading-snug text-sky-800">
                  <span className="block font-display text-sm font-semibold text-sky-900">Already within target</span>
                  Originals kept untouched — zero quality loss.
                </p>
              </div>
            ) : targetBytes != null ? (
              achieved ? (
                <div className="anim-pop mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <Sigma size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                  <p className="text-xs leading-snug text-emerald-800">
                    <span className="block font-display text-sm font-semibold text-emerald-900">Target achieved — verified</span>
                    Actual combined output <span className="font-mono font-bold">{formatBytes(stats.outputBytes)}</span> ≤ target{" "}
                    <span className="font-mono font-bold">{formatBytes(targetBytes)}</span>.
                  </p>
                </div>
              ) : (
                <div className="anim-pop mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                    <p className="text-xs leading-snug text-amber-800">
                      <span className="block font-display text-sm font-semibold text-amber-900">Landed above target</span>
                      Single-pass estimate finished {formatBytes(stats.outputBytes - targetBytes)} over. Nothing was re-compressed — tighten once if you need it smaller.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onTighten}
                    className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-800 transition-all hover:bg-amber-100 active:scale-95"
                  >
                    <Zap size={13} /> Tighten & re-run
                  </button>
                </div>
              )
            ) : (
              <div className="anim-pop mt-4 flex items-start gap-2.5 rounded-xl border border-lab-200 bg-lab-50 p-3">
                <Sparkles size={16} className="mt-0.5 shrink-0 text-lab-600" />
                <p className="text-xs leading-snug text-lab-800">
                  <span className="block font-display text-sm font-semibold text-lab-900">Auto compression complete</span>
                  Saved <span className="font-mono font-bold">{formatBytes(Math.max(0, stats.totalOrig - stats.outputBytes))}</span> at quality {Math.round(settings.quality * 100)}% — one pass, full resolution.
                </p>
              </div>
            )
          )}
          {cancelled && (
            <div className="anim-pop mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <Ban size={16} className="mt-0.5 shrink-0 text-amber-600" />
              <p className="text-xs leading-snug text-amber-800">
                <span className="block font-display text-sm font-semibold text-amber-900">Cancelled</span>
                {stats.doneCount} of {items.length} finished — completed files are kept and downloadable.
              </p>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Stat icon={HardDrive} label="Original" value={formatBytes(stats.totalOrig)} />
            <Stat icon={Target} label="Target" value={targetBytes != null ? formatBytes(targetBytes) : "Auto"} tone="sky" />
            <Stat icon={FileImage} label={running ? "Output so far" : "Output"} value={formatBytes(stats.outputBytes)} tone={overTarget ? "amber" : "lab"} />
            <Stat icon={TrendingDown} label="Saved" value={formatBytes(Math.max(0, stats.totalOrig - stats.outputBytes))} sub={formatPct(Math.max(0, reduction))} tone="emerald" />
            <Stat icon={CheckCircle2} label="Completed" value={`${stats.doneCount}/${items.length}`} tone={stats.doneCount === items.length ? "emerald" : "stone"} />
            <Stat icon={Activity} label="Speed" value={stats.speed > 0 ? `${formatBytes(stats.speed)}/s` : "—"} tone="dye" />
            <Stat icon={Timer} label="Elapsed" value={formatDuration(stats.elapsed)} sub={running && stats.eta != null ? `~${formatDuration(stats.eta)} left` : undefined} />
            <Stat icon={Wand2} label="Format" value={formatLabel} sub={`quality ${Math.round(settings.quality * 100)}%`} />
          </div>

          {targetBytes != null && (
            <SizeRunway
              originalBytes={stats.totalOrig}
              targetBytes={targetBytes}
              currentBytes={stats.outputBytes}
              achieved={stats.outputBytes > 0 && stats.outputBytes <= targetBytes}
              running={running}
            />
          )}

          {running && (
            <div className="mt-4">
              <Bar percent={stats.percent} shimmer />
              <p className="mt-1.5 font-mono text-[11px] text-stone-500">
                {Math.round(stats.percent)}% · {summary?.workerEngine === false ? "compatibility engine" : "worker engines"} · budgets locked before encode
              </p>
            </div>
          )}

          {summary?.warnings?.length > 0 && (
            <div className="mt-3 max-h-32 space-y-1.5 overflow-y-auto pr-1">
              {summary.warnings.map((w, i) => (
                <div
                  key={i}
                  className={cx(
                    "flex items-start gap-2 rounded-lg border p-2.5 text-[11px] leading-snug",
                    w.tone === "rose" ? "border-rose-200 bg-rose-50 text-rose-800"
                      : w.tone === "sky" ? "border-sky-200 bg-sky-50 text-sky-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  )}
                >
                  {w.tone === "sky" ? <Info size={12} className="mt-0.5 shrink-0" /> : <AlertTriangle size={12} className="mt-0.5 shrink-0" />}
                  {w.message}
                </div>
              ))}
            </div>
          )}

          {(done || cancelled) && (
            <div className="mt-4 space-y-2 border-t border-stone-200/70 pt-4">
              <button
                type="button"
                disabled={zip.busy || resultsCount === 0}
                onClick={onZip}
                className="inline-flex h-12 w-full items-center cursor-pointer justify-center gap-2 rounded-xl bg-stone-900 font-display text-base font-semibold text-white transition-all hover:bg-stone-700 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
              >
                {zip.busy ? (
                  <><Loader2 size={18} className="animate-spin" /> Packaging… {Math.round(zip.percent)}%</>
                ) : (
                  <><Archive size={18} /> Download ZIP · {resultsCount} file{resultsCount !== 1 && "s"}</>
                )}
              </button>
              {zip.busy && <Bar percent={zip.percent} shimmer />}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] leading-snug text-stone-500">
                  Images total <span className="font-mono font-semibold text-stone-700">{formatBytes(stats.outputBytes)}</span> · ZIP adds slight metadata overhead.
                </p>
                {zip.archiveSize && <Chip tone="stone">Archive {formatBytes(zip.archiveSize)}</Chip>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onRerun}
                  disabled={zip.busy}
                  className="inline-flex cursor-pointer h-10 items-center justify-center gap-1.5 rounded-xl border border-stone-300 text-sm font-medium text-stone-700 transition-all hover:border-lab-400 hover:bg-lab-50 hover:text-lab-700 active:scale-[0.98] disabled:opacity-50"
                >
                  <RotateCcw size={14} /> Run again
                </button>
                <button
                  type="button"
                  onClick={onAdjust}
                  disabled={zip.busy}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-300 text-sm font-medium text-stone-700 transition-all hover:border-lab-400 hover:bg-lab-50 hover:text-lab-700 active:scale-[0.98] disabled:opacity-50"
                >
                  <ArrowLeft size={14} /> Adjust settings
                </button>
              </div>
              <button
                type="button"
                onClick={onNewBatch}
                disabled={zip.busy}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-stone-500 transition-all hover:bg-stone-100 hover:text-stone-800 active:scale-[0.98] disabled:opacity-50"
              >
                <Plus size={14} /> Start a new batch
              </button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default memo(ProcessingScreen);