import { memo, useRef, useState } from "react";
import {
  ImagePlus,
  Upload,
  Sparkles,
  Loader2,
  ShieldCheck,
  Zap,
  Gauge,
  ArrowRight,
  Layers,
  Cpu,
} from "lucide-react";
import { Card, Chip, cx } from "./ui";
import { formatBytes, MAX_FILES } from "../../utils/imageCompressionUtils";

function UploadScreen({ onFiles, onSamples, samplesBusy, adding, items, onContinue }) {
  const inputRef = useRef(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const count = items.length;
  const totalBytes = items.reduce((s, it) => s + it.size, 0);

  const openPicker = () => inputRef.current?.click();

  return (
    <div className="mx-auto max-w-3xl">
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

      <div className="mb-8 text-center">
        <Chip tone="lab" className="mb-4 px-3 py-1">
          <Cpu size={13} /> Single-pass engine · 2 parallel lanes · nothing leaves your device
        </Chip>
        <h1 className="font-display text-3xl font-bold tracking-tight text-stone-900 sm:text-5xl">
          Squeeze the batch.
          <span className="block bg-linear-to-r from-lab-600 via-sky-600 to-dye-600 bg-clip-text text-transparent">
            Keep the pixels that matter.
          </span>
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-stone-600 sm:text-base">
          Drop your images, pick a format and quality — or type an exact combined size — and CosmicCompress
          compresses everything in one fast pass.
        </p>
      </div>

      <Card className="p-4 sm:p-6">
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload images: drop files here, or press Enter to browse"
          onClick={openPicker}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openPicker();
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            dragDepth.current = 0;
            setDragging(false);
            if (e.dataTransfer?.files?.length) onFiles(e.dataTransfer.files);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            if (Array.from(e.dataTransfer?.types || []).includes("Files")) {
              dragDepth.current += 1;
              setDragging(true);
            }
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (dragDepth.current === 0) setDragging(false);
          }}
          className={cx(
            "relative select-none rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-300 sm:p-12",
            dragging
              ? "cursor-copy scale-[1.01] border-dye-500 bg-dye-50/60 shadow-lift"
              : "cursor-pointer border-lab-300 bg-linear-to-br from-lab-50/70 via-white to-dye-50/50 hover:border-lab-400 hover:shadow-card"
          )}
        >
          <div
            className={cx(
              "mx-auto grid size-16 place-items-center rounded-2xl bg-linear-to-br from-lab-500 to-dye-500 text-white shadow-lift transition-transform duration-300 sm:size-20",
              dragging && "anim-floaty"
            )}
          >
            {adding ? <Loader2 size={30} className="animate-spin" /> : <ImagePlus size={30} strokeWidth={2} />}
          </div>
          <h2 className="mt-5 font-display text-xl font-semibold text-stone-900 sm:text-2xl">
            {adding ? "Reading your files…" : dragging ? "Release to add images" : "Drop images here"}
          </h2>
          <p className="mt-1.5 text-sm text-stone-500">or click to browse · pasting from the clipboard works too</p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            <Chip tone="lab">JPG</Chip>
            <Chip tone="lab">PNG</Chip>
            <Chip tone="lab">WEBP</Chip>
            <Chip tone="stone">up to {MAX_FILES} images · 80 MB each</Chip>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openPicker();
              }}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white transition-all duration-150 hover:bg-stone-700 active:scale-95"
            >
              <Upload size={16} /> Browse filesasd
            </button>
            <button
              type="button"
              disabled={samplesBusy}
              title="Generates 6 demo images locally so you can test instantly"
              onClick={(e) => {
                e.stopPropagation();
                onSamples();
              }}
              className="inline-flex cursor-pointer h-11 items-center gap-2 rounded-xl border border-lab-300 bg-white px-5 text-sm font-semibold text-lab-700 transition-all duration-150 hover:border-lab-400 hover:bg-lab-50 active:scale-95 disabled:opacity-50"
            >
              {samplesBusy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {samplesBusy ? "Rendering…" : "Try sample images"}
            </button>
          </div>
        </div>

        {count > 0 && (
          <div className="anim-rise mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-3">
                {items.slice(0, 5).map((it) => (
                  <span key={it.id} className="checker size-9 overflow-hidden rounded-lg border-2 border-white shadow-sm">
                    {it.thumbUrl ? (
                      <img src={it.thumbUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="block h-full w-full animate-pulse bg-stone-200" />
                    )}
                  </span>
                ))}
                {count > 5 && (
                  <span className="grid size-9 place-items-center rounded-lg border-2 border-white bg-stone-900 font-mono text-[10px] font-bold text-white shadow-sm">
                    +{count - 5}
                  </span>
                )}
              </div>
              <p className="text-sm text-stone-700">
                <span className="font-semibold">{count}</span> image{count !== 1 && "s"} ·{" "}
                <span className="font-mono font-semibold">{formatBytes(totalBytes)}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-linear-to-r from-lab-600 to-dye-600 px-4 text-sm font-semibold text-white shadow-lift transition-all hover:brightness-110 active:scale-95"
            >
              Continue <ArrowRight size={15} />
            </button>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Zap, title: "One pass, two lanes", text: "Each image is encoded exactly once — budgets are decided up front, so nothing is ever re-compressed." },
          { icon: Gauge, title: "Auto or exact target", text: "Skip the size input for smart auto compression, or type a combined KB/MB target and we allocate it per image." },
          { icon: ShieldCheck, title: "Private by design", text: "Everything runs in your browser with local workers. No uploads, no tracking, no storage." },
        ].map((f, i) => (
          <Card key={f.title} className="anim-rise p-4" style={{ animationDelay: `${120 + i * 80}ms` }}>
            <span className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-lab-50 to-dye-50 text-lab-700">
              <f.icon size={17} />
            </span>
            <p className="mt-2.5 font-display text-sm font-semibold text-stone-900">{f.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-stone-500">{f.text}</p>
          </Card>
        ))}
      </div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-stone-400">
        <Layers size={13} /> Batch ZIP export · per-image downloads · before/after comparison
      </p>
    </div>
  );
}

export default memo(UploadScreen);