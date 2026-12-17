import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, Plus, Trash2, Target, Sparkles, Zap, Play, Loader2, Wand2, ShieldCheck,
  Camera, Image as ImageIcon, Info, AlertTriangle, Check, Images, Search, ChevronDown,
  Lock, Unlock, RotateCcw, SlidersHorizontal,
} from "lucide-react";
import { Card, SectionHead, Chip, Toggle, IconBtn, cx } from "./ui";
import { FORMATS, formatBytes, formatPct, clamp, savedPct, MB } from "../../utils/imageCompressionUtils";

const FORMAT_ICONS = { wand: Wand2, shield: ShieldCheck, zap: Zap, camera: Camera, image: ImageIcon };
const PRESETS = [
  { value: "500", unit: "KB", label: "500 KB" },
  { value: "1", unit: "MB", label: "1 MB" },
  { value: "2", unit: "MB", label: "2 MB" },
  { value: "5", unit: "MB", label: "5 MB" },
  { value: "10", unit: "MB", label: "10 MB" },
];
const SORTS = [
  { key: "added", label: "Queue order" },
  { key: "name", label: "Name A→Z" },
  { key: "big", label: "Largest first" },
  { key: "small", label: "Smallest first" },
];
const FILTERS = [
  { key: "all", label: "All" },
  { key: "alpha", label: "Transparent" },
  { key: "large", label: "> 2 MB" },
  { key: "locked", label: "Protected" },
];

const ImageTile = memo(function ImageTile({ item, plan, targetMode, onRemove, onToggleLock, index }) {
  const budgetPct = plan && item.size > 0 ? clamp((plan.predicted / item.size) * 100, 2, 100) : null;
  return (
    <div
      className={cx(
        "anim-rise group relative overflow-hidden rounded-xl border bg-white transition-all duration-200 hover:shadow-card",
        item.locked ? "border-amber-300 ring-2 ring-amber-300/40" : "border-stone-200 hover:border-lab-300"
      )}
      style={{ animationDelay: `${Math.min(index * 25, 300)}ms` }}
    >
      <div className="checker relative aspect-square">
        {item.thumbUrl ? (
          <img src={item.thumbUrl} alt={item.name} className="h-full w-full object-cover" draggable={false} />
        ) : (
          <div className="h-full w-full animate-pulse bg-stone-200" />
        )}
        <button
          type="button"
          aria-label={`Remove ${item.name}`}
          onClick={() => onRemove(item.id)}
          className="absolute right-1.5 top-1.5 grid size-7 place-items-center cursor-pointer rounded-lg bg-stone-900/70 text-white backdrop-blur-sm transition-all hover:bg-rose-600 active:scale-90 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Trash2 size={13} />
        </button>
        <div className="absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
          {item.hasAlpha && (
            <span className="rounded-md bg-stone-900/70 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white backdrop-blur-sm">ALPHA</span>
          )}
          {item.locked && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white backdrop-blur-sm">
              <Lock size={9} /> SAFE
            </span>
          )}
        </div>
      </div>
      <div className="p-2">
        <div className="flex items-center gap-1">
          <p className="min-w-0 flex-1 truncate text-[11px] font-medium text-stone-800" title={item.name}>{item.name}</p>
          <IconBtn
            icon={item.locked ? Lock : Unlock}
            label={item.locked ? "Unprotect — allow compression" : "Protect — keep this original untouched"}
            tone={item.locked ? "amber" : "stone"}
            onClick={() => onToggleLock(item.id)}
            className="size-6 cursor-pointer"
          />
        </div>
        <p className="font-mono text-[10px] text-stone-500">
          {item.width ? `${item.width}×${item.height}` : "…"} · {formatBytes(item.size)}
        </p>
        {targetMode && plan && (
          <div className="mt-1">
            <div className="flex items-center justify-between font-mono text-[9px]">
              <span className={plan.keepOriginal ? "text-amber-600" : "text-lab-700"}>
                {item.locked ? "protected" : plan.keepOriginal ? "kept as-is" : `~${formatBytes(plan.predicted)}`}
              </span>
              {!plan.keepOriginal && <span className="text-stone-400">q{Math.round(plan.q * 100)}</span>}
            </div>
            <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-stone-200">
              <div
                className={cx("h-full rounded-full", plan.keepOriginal ? "bg-amber-400" : "bg-linear-to-r from-lab-500 to-dye-500")}
                style={{ width: `${budgetPct}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

function ConfigureScreen({
  items, settings, onChange, onFiles, onRemove, onClear, onBack, onCompress,
  estimate, readingCount, targetParse, webpOK, onToggleLock, onResetSettings,
}) {
  const inputRef = useRef(null);
  const [confirming, setConfirming] = useState(false);
  const confirmTimer = useRef(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("added");
  const [filter, setFilter] = useState("all");

  useEffect(() => () => clearTimeout(confirmTimer.current), []);

  const totalOrig = items.reduce((s, it) => s + it.size, 0);
  const targetMode = settings.mode === "target";
  const targetBytes = targetParse.bytes;
  const alreadyFits = targetMode && !targetParse.error && totalOrig > 0 && targetBytes >= totalOrig;
  const reduction = targetMode && !targetParse.error && totalOrig > 0 && targetBytes < totalOrig ? (1 - targetBytes / totalOrig) * 100 : 0;
  const qualityValue = Math.round(settings.quality * 100);
  const alphaCount = items.filter((it) => it.hasAlpha).length;
  const busy = readingCount > 0;
  const canCompress = items.length > 0 && !busy && (!targetMode || !targetParse.error);
  const estPct = estimate.totalOrig > 0 ? savedPct(estimate.totalOrig, estimate.totalPredicted) : 0;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = items.filter((it) => {
      if (q && !it.name.toLowerCase().includes(q)) return false;
      if (filter === "alpha") return it.hasAlpha;
      if (filter === "large") return it.size > 2 * MB;
      if (filter === "locked") return it.locked;
      return true;
    });
    if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "big") list = [...list].sort((a, b) => b.size - a.size);
    if (sort === "small") list = [...list].sort((a, b) => a.size - b.size);
    return list;
  }, [items, query, sort, filter]);

  const disabledReason = busy
    ? `Reading ${readingCount} file${readingCount !== 1 ? "s" : ""}…`
    : items.length === 0
    ? "Add images to continue."
    : targetMode && targetParse.error
    ? targetParse.error
    : alreadyFits
    ? "Already fits — originals will be kept untouched."
    : targetMode
    ? `Aiming for ${formatBytes(targetBytes)} combined · −${formatPct(reduction)}`
    : `Auto · quality ${qualityValue}% · full resolution · fastest single pass`;

  const handleClear = () => {
    if (!confirming) {
      setConfirming(true);
      clearTimeout(confirmTimer.current);
      confirmTimer.current = setTimeout(() => setConfirming(false), 3000);
      return;
    }
    clearTimeout(confirmTimer.current);
    setConfirming(false);
    onClear();
  };

  const compressBtn = (compact = false) => (
    <button
      type="button"
      disabled={!canCompress}
      onClick={onCompress}
      className={cx(
        "inline-flex items-center cursor-pointer justify-center gap-2 rounded-xl bg-linear-to-r from-lab-600 via-sky-600 to-dye-600 font-display font-semibold text-white shadow-lift transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100",
        compact ? "h-11 px-5 text-sm" : "h-12 w-full text-base"
      )}
    >
      {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} />}
      Compress {items.length} image{items.length !== 1 && "s"}
    </button>
  );

  return (
    <div className="pb-24 lg:pb-0">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="grid size-10 place-items-center rounded-xl border border-stone-300 bg-white text-stone-600 transition-all hover:border-lab-400 hover:text-lab-700 active:scale-95"
            aria-label="Back to upload"
          >
            <ArrowLeft size={17} />
          </button>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">Configure your batch</h1>
            <p className="text-xs text-stone-500 sm:text-sm">
              {items.length} image{items.length !== 1 && "s"} · <span className="font-mono font-semibold">{formatBytes(totalOrig)}</span> original
              {estimate.lockedCount > 0 && <> · <span className="font-semibold text-amber-700">{estimate.lockedCount} protected</span></>}
            </p>
          </div>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className={cx(
              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all active:scale-95",
              confirming ? "border-rose-300 bg-rose-50 text-rose-700" : "border-stone-200 bg-white text-stone-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            )}
          >
            <Trash2 size={13} /> {confirming ? "Confirm clear?" : "Clear all"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <Card className="p-4 sm:p-5 lg:col-span-7">
          <SectionHead
            icon={Images}
            title="Uploaded images"
            sub={targetMode ? "Per-image budgets allocated from your target" : "Auto mode — smart quality, full resolution"}
            right={
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex cursor-pointer h-9 items-center gap-1.5 rounded-lg border border-lab-300 bg-white px-3 text-xs font-semibold text-lab-700 transition-all hover:bg-lab-50 active:scale-95"
              >
                <Plus size={14} /> Add more
              </button>
            }
          />

          {items.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[160px] flex-1">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search filenames…"
                  aria-label="Search filenames"
                  className="h-9 w-full rounded-lg border border-stone-300 bg-white pl-8 pr-3 text-sm text-stone-800 transition-colors focus:border-lab-500"
                />
              </div>
              <div className="relative">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort images"
                  className="h-9 appearance-none rounded-lg border border-stone-300 bg-white pl-3 pr-8 text-xs font-semibold text-stone-700 transition-colors focus:border-lab-500"
                >
                  {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
              </div>
              <div className="flex flex-wrap gap-1">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    aria-pressed={filter === f.key}
                    className={cx(
                      "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all active:scale-95",
                      filter === f.key ? "border-lab-500 bg-lab-600 text-white" : "border-stone-300 bg-white text-stone-600 hover:border-lab-400 hover:text-lab-700"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {items.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-stone-300 bg-stone-50/50 px-6 py-12 text-center">
              <Images size={26} className="mx-auto text-stone-300" />
              <p className="mt-2 font-display font-semibold text-stone-600">Queue is empty</p>
              <button
                type="button"
                onClick={onBack}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-stone-900 px-4 text-xs font-semibold text-white transition-all hover:bg-stone-700 active:scale-95"
              >
                <ArrowLeft size={13} /> Back to upload
              </button>
            </div>
          ) : visible.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-stone-300 bg-stone-50/50 px-6 py-10 text-center">
              <Search size={22} className="mx-auto text-stone-300" />
              <p className="mt-2 text-sm font-semibold text-stone-600">No images match this view</p>
              <button
                type="button"
                onClick={() => { setQuery(""); setFilter("all"); }}
                className="mt-2 text-xs font-semibold text-lab-700 hover:underline"
              >
                Clear search & filters
              </button>
            </div>
          ) : (
            <>
              <div className="mt-3 grid max-h-[520px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-4">
                {visible.map((item, i) => (
                  <ImageTile
                    key={item.id}
                    item={item}
                    index={i}
                    plan={estimate.plans.get(item.id)}
                    targetMode={targetMode && !targetParse.error}
                    onRemove={onRemove}
                    onToggleLock={onToggleLock}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="grid aspect-[1/1.32] place-items-center cursor-pointer rounded-xl border-2 border-dashed border-stone-300 text-stone-400 transition-all hover:border-lab-400 hover:bg-lab-50/50 hover:text-lab-600 active:scale-[0.98]"
                  aria-label="Add more images"
                >
                  <span className="flex flex-col items-center gap-1.5">
                    <Plus size={22} />
                    <span className="text-xs font-semibold">Add more</span>
                  </span>
                </button>
              </div>
              {visible.length !== items.length && (
                <p className="mt-2 text-[11px] text-stone-500">
                  Showing {visible.length} of {items.length} · display only — compression still runs on the whole queue.
                </p>
              )}
            </>
          )}
        </Card>

        <div className="space-y-5 lg:sticky lg:top-36 lg:col-span-5">
          <Card className="p-4 sm:p-5">
            <SectionHead
              icon={SlidersHorizontal}
              title="Compression settings"
              sub="Applied once — no re-compression loops"
              right={<IconBtn icon={RotateCcw} label="Reset settings to defaults" onClick={onResetSettings} />}
            />

            <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Compression mode">
              {[
                { key: "auto", icon: Sparkles, title: "Auto", desc: "Fastest · smart quality" },
                { key: "target", icon: Target, title: "Target size", desc: "Exact combined KB / MB" },
              ].map((m) => {
                const selected = settings.mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChange({ mode: m.key })}
                    className={cx(
                      "rounded-xl border p-3 text-left transition-all duration-200 active:scale-[0.98]",
                      selected ? "border-lab-400 bg-lab-50/70 ring-2 ring-lab-500/30" : "border-stone-200 bg-white hover:border-lab-300"
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <m.icon size={16} className={selected ? "text-lab-600" : "text-stone-400"} />
                      {selected && <Check size={14} className="text-lab-600" />}
                    </span>
                    <span className="mt-1.5 block font-display text-sm font-semibold text-stone-900">{m.title}</span>
                    <span className="block text-[11px] text-stone-500">{m.desc}</span>
                  </button>
                );
              })}
            </div>

            {targetMode && (
              <div className="anim-rise mt-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3">
                <label htmlFor="pp-target" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
                  Target combined size
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="pp-target"
                    type="number"
                    min="0.01"
                    step="any"
                    inputMode="decimal"
                    value={settings.value}
                    onChange={(e) => onChange({ value: e.target.value })}
                    placeholder="e.g. 2"
                    className={cx(
                      "pp-num h-11 min-w-0 flex-1 rounded-xl border bg-white px-3 font-mono text-base font-semibold text-stone-900 transition-colors focus:border-lab-500",
                      targetParse.error ? "border-rose-300" : "border-stone-300"
                    )}
                  />
                  <div className="flex rounded-xl border border-stone-300 bg-white p-0.5">
                    {["KB", "MB"].map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => onChange({ unit: u })}
                        className={cx(
                          "rounded-lg px-3 font-mono text-sm font-semibold transition-all",
                          settings.unit === u ? "bg-lab-600 text-white shadow-sm" : "text-stone-500 hover:text-lab-700"
                        )}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                {targetParse.error && <p className="mt-1.5 text-xs font-medium text-rose-600">{targetParse.error}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => {
                    const active = settings.value === p.value && settings.unit === p.unit;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => onChange({ value: p.value, unit: p.unit })}
                        className={cx(
                          "rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold transition-all active:scale-95",
                          active ? "border-lab-500 bg-lab-600 text-white" : "border-stone-300 bg-white text-stone-600 hover:border-lab-400 hover:text-lab-700"
                        )}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                {totalOrig > 0 && !targetParse.error && (
                  <p className="mt-2 text-[11px] text-stone-500">
                    {alreadyFits ? (
                      <span className="font-medium text-emerald-700">Already fits — originals will be kept.</span>
                    ) : (
                      <>Needs <span className="font-mono font-bold text-dye-600">−{formatPct(reduction)}</span> · budgets split proportionally per image before encoding.</>
                    )}
                  </p>
                )}
              </div>
            )}

            <div className="mt-4">
              <div className="flex items-center justify-between">
                <label htmlFor="pp-quality" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
                  {targetMode ? "Minimum quality floor" : "Quality"}
                </label>
                <span className="rounded-lg bg-lab-50 px-2 py-0.5 font-mono text-sm font-bold text-lab-700">{qualityValue}%</span>
              </div>
              <input
                id="pp-quality"
                type="range"
                min="10"
                max="95"
                step="1"
                value={qualityValue}
                onChange={(e) => onChange({ quality: Number(e.target.value) / 100 })}
                className="pp-range mt-2.5"
                style={{ "--fill": `${((qualityValue - 10) / 85) * 100}%` }}
              />
              <div className="mt-1 flex justify-between text-[10px] text-stone-400">
                <span>Smaller file</span>
                <span>Better quality</span>
              </div>
              <p className="mt-1 text-[11px] text-stone-500">
                {targetMode
                  ? "The planner never encodes below this quality — it shrinks dimensions instead."
                  : "Every image is encoded once at this quality."}
              </p>
            </div>

            <div className="mt-4">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">Output format</span>
              <div className="mt-1.5 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Output format">
                {FORMATS.map((f) => {
                  const Icon = FORMAT_ICONS[f.icon];
                  const selected = settings.format === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      title={f.desc}
                      onClick={() => onChange({ format: f.key })}
                      className={cx(
                        "flex flex-col items-center gap-1 rounded-xl border py-2.5 transition-all duration-200 active:scale-95",
                        selected ? "border-lab-400 bg-lab-50/70 ring-2 ring-lab-500/30" : "border-stone-200 bg-white hover:border-lab-300"
                      )}
                    >
                      <Icon size={16} className={selected ? "text-lab-600" : "text-stone-400"} />
                      <span className={cx("text-[10px] font-semibold", selected ? "text-lab-700" : "text-stone-600")}>{f.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-stone-500">
                <Info size={12} className="mt-0.5 shrink-0 text-lab-500" />
                {FORMATS.find((f) => f.key === settings.format)?.desc}
                {settings.format === "auto" && !webpOK && " (WebP unavailable here — falls back to JPG/PNG.)"}
                {settings.format === "png" && " PNG is lossless — savings come from smart resizing in target mode."}
              </p>
              {settings.format === "jpg" && alphaCount > 0 && (
                <p className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] leading-snug text-amber-800">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                  {alphaCount} transparent image{alphaCount > 1 ? "s" : ""} will be flattened onto white — JPG cannot store transparency. Protect them with the lock to keep alpha.
                </p>
              )}
            </div>

            {targetMode && (
              <div className="mt-4 border-t border-stone-200/70 pt-3">
                <Toggle
                  checked={settings.smartResize}
                  onChange={(v) => onChange({ smartResize: v })}
                  label="Smart resize when needed"
                  hint="Only after the quality floor is reached. Aspect ratio preserved."
                />
              </div>
            )}

            <div className="mt-4 rounded-xl border border-lab-200 bg-linear-to-br from-lab-50/80 to-dye-50/60 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-lab-800">Estimated output</span>
                <Chip tone="lab">single pass · 2 lanes</Chip>
              </div>
              {items.length === 0 ? (
                <p className="mt-1.5 text-sm text-stone-500">Add images to see the estimate.</p>
              ) : (
                <>
                  <p className="mt-1 font-mono text-2xl font-bold text-stone-900">
                    ~{formatBytes(estimate.totalPredicted)}
                    <span className="ml-2 text-sm font-semibold text-emerald-600">−{formatPct(Math.max(0, estPct))}</span>
                  </p>
                  <p className="font-mono text-[11px] text-stone-500">
                    likely range {formatBytes(estimate.totalPredicted * 0.8)} – {formatBytes(estimate.totalPredicted * 1.25)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {estimate.keepCount > 0 && <Chip tone="amber">{estimate.keepCount} kept as-is</Chip>}
                    {estimate.lockedCount > 0 && <Chip tone="amber"><Lock size={10} /> {estimate.lockedCount} protected</Chip>}
                    {estimate.flattenCount > 0 && <Chip tone="amber">{estimate.flattenCount} alpha → white</Chip>}
                    {estimate.bestEffortCount > 0 && targetMode && <Chip tone="rose">{estimate.bestEffortCount} may exceed budget</Chip>}
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 hidden lg:block">
              {compressBtn()}
              <p className="mt-2 text-center text-xs text-stone-500">{disabledReason}</p>
            </div>
          </Card>
        </div>
      </div>

      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/92 px-4 py-3 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-sm font-bold text-stone-900">~{formatBytes(estimate.totalPredicted)}</p>
            <p className="truncate text-[10px] text-stone-500">{disabledReason}</p>
          </div>
          {compressBtn(true)}
        </div>
      </div>
    </div>
  );
}

export default memo(ConfigureScreen);